"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { saveAlbumTrackRating } from "@/app/actions/albums";
import { LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { ArrowRight, Check, Lock, Unlock } from "lucide-react";
import { getColorForScore } from "@/lib/colors";
import { getMinTracksRequired, type AlbumProgressSummary } from "@/lib/albumProgress";

function AlbumCustomDot(props: { cx?: number; cy?: number; payload?: { score: number } }) {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null || !payload) return null;
  return (
    <circle cx={cx} cy={cy} r={4} fill={getColorForScore(payload.score)} stroke="#000" strokeWidth={2} />
  );
}

function AlbumCustomEQBar(props: { fill?: string; x?: number; y?: number; width?: number; height?: number }) {
  const { fill = "#eab308", x = 0, y = 0, width = 0, height = 0 } = props;
  const boxHeight = 6;
  const gap = 3;
  const totalBoxes = Math.max(1, Math.floor(height / (boxHeight + gap)));
  const boxes = [];

  for (let i = 0; i < totalBoxes; i++) {
    const currentY = y + height - (i + 1) * (boxHeight + gap);
    const opacity = 0.4 + 0.6 * ((i + 1) / totalBoxes);
    boxes.push(
      <rect
        key={i}
        x={x}
        y={currentY}
        width={width}
        height={boxHeight}
        fill={fill}
        rx={2}
        ry={2}
        opacity={opacity}
      />
    );
  }

  const peakY = y - (boxHeight + gap);
  if (height > 10) {
    boxes.push(
      <rect
        key="peak"
        x={x}
        y={peakY}
        width={width}
        height={4}
        fill={fill}
        rx={2}
        ry={2}
        opacity={1}
        style={{ filter: `drop-shadow(0 0 4px ${fill})` }}
      />
    );
  }

  return <g>{boxes}</g>;
}

export function AlbumGraphUI({
  albumId,
  tracks,
  initialProgress,
}: {
  albumId: string;
  tracks: any[];
  initialProgress: AlbumProgressSummary;
}) {
  const [saving, setSaving] = useState<number | null>(null);

  const [savedRatings, setSavedRatings] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    for (const t of initialProgress.tracks) {
      if (t.score10 !== null) {
        map[t.trackNumber] = t.score10;
      }
    }
    return map;
  });

  const [draftRatings, setDraftRatings] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    for (const t of initialProgress.tracks) {
      if (t.score10 !== null) {
        map[t.trackNumber] = t.score10;
      }
    }
    return map;
  });

  const musicMatchedSet = useMemo(() => {
    const set = new Set<number>();
    for (const t of initialProgress.tracks) {
      if (t.source === "music") set.add(t.trackNumber);
    }
    return set;
  }, [initialProgress.tracks]);

  const handleRatingChange = (trackNum: number, value: number) => {
    setDraftRatings((prev) => ({ ...prev, [trackNum]: value }));
  };

  const saveRating = async (trackNum: number) => {
    const score = draftRatings[trackNum] !== undefined ? draftRatings[trackNum] : 5.0;

    setSaving(trackNum);
    try {
      await saveAlbumTrackRating(albumId, trackNum, score);
      setSavedRatings((prev) => ({ ...prev, [trackNum]: score }));
    } catch (error) {
      console.error(error);
    } finally {
      setTimeout(() => setSaving(null), 1000);
    }
  };

  const chartData = useMemo(() => {
    return tracks
      .map((t) => ({
        name: `Track ${t.trackNumber}`,
        score: savedRatings[t.trackNumber],
      }))
      .filter((t) => t.score !== undefined);
  }, [savedRatings, tracks]);

  const ratedScores = Object.values(savedRatings);
  const albumAverage =
    ratedScores.length > 0
      ? ratedScores.reduce((a, b) => a + b, 0) / ratedScores.length
      : undefined;

  const totalTracks = tracks.length;
  const minRequiredTracks = getMinTracksRequired(totalTracks);
  const isAlbumUnlocked = totalTracks === 0 || ratedScores.length >= minRequiredTracks;
  const remainingTracks = Math.max(0, minRequiredTracks - ratedScores.length);

  return (
    <div className="flex flex-col gap-8">
      {/* Banner de desbloqueo de valoración de álbum (Regla 50%) */}
      <div
        className={`glass-card p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isAlbumUnlocked ? "border-emerald-500/45 bg-emerald-500/10" : "border-amber-500/35 bg-amber-500/10"
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isAlbumUnlocked
                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                : "bg-amber-500/20 border-amber-500/50 text-amber-300"
            }`}
          >
            {isAlbumUnlocked ? <Unlock size={18} /> : <Lock size={18} />}
          </div>
          <div>
            <p className="text-sm font-extrabold text-white">
              {isAlbumUnlocked && albumAverage !== undefined
                ? `Nota del Álbum: ${Math.round(albumAverage * 100)} / 1000 (${ratedScores.length}/${totalTracks} canciones)`
                : `Progreso para valorar el álbum: ${ratedScores.length}/${totalTracks} canciones`}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              {isAlbumUnlocked
                ? `Ya alcanzaste al menos la mitad (${minRequiredTracks} pistas). La nota del álbum se guarda automáticamente con el promedio de tus canciones valoradas.`
                : `Un álbum se valora únicamente por el promedio de sus canciones. Valora al menos la mitad (${minRequiredTracks} pistas): te faltan ${remainingTracks} más.`}
            </p>
          </div>
        </div>
        <Link
          href={`/rate/album/${albumId}`}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shrink-0 ${
            isAlbumUnlocked
              ? "bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/25"
              : "bg-white/10 hover:bg-white/15 text-slate-200 border border-white/10"
          }`}
        >
          {isAlbumUnlocked ? "Ver ficha del Álbum" : "Volver al Álbum"}
          <ArrowRight size={14} />
        </Link>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        
        {/* Columna Izquierda: Gráfica Recharts */}
        <div className="glass-card p-6 h-[550px] flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-white">Curva del Álbum</h3>
            {albumAverage !== undefined && (
              <div className="flex items-center gap-3 bg-black/40 px-3 py-2 rounded-xl border border-white/10">
                <span className="text-neutral-400 text-sm font-medium uppercase tracking-wider">Nota Media</span>
                <div 
                  className="px-4 py-1 rounded-lg font-black text-white shadow-lg border border-white/20"
                  style={{ backgroundColor: getColorForScore(albumAverage) }}
                >
                  {albumAverage.toFixed(2)}
                </div>
              </div>
            )}
          </div>
          {chartData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-neutral-500 text-sm">
              Valora canciones para generar la gráfica
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <defs>
                    <linearGradient id="scoreGradient" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="rgb(239, 68, 68)" />
                      <stop offset="25%" stopColor="rgb(249, 168, 21)" />
                      <stop offset="50%" stopColor="rgb(163, 230, 53)" />
                      <stop offset="75%" stopColor="rgb(16, 185, 129)" />
                      <stop offset="100%" stopColor="rgb(37, 99, 235)" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={11} tickMargin={10} />
                  <YAxis domain={[0, 10]} stroke="rgba(255,255,255,0.3)" fontSize={11} tickCount={11} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'rgba(0,0,0,0.9)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px' }}
                    itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                    formatter={(value: any) => [<span key="val" style={{color: getColorForScore(value)}}>{Number(value).toFixed(2)}</span>, 'Puntuación']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="score" 
                    stroke="url(#scoreGradient)" 
                    strokeWidth={4} 
                    dot={<AlbumCustomDot />}
                    activeDot={{ r: 7, stroke: '#fff', strokeWidth: 2, fill: '#000' }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Columna Derecha: Lista de Tracks */}
        <div className="glass-card p-6 flex flex-col h-[550px]">
          <h3 className="text-xl font-bold text-white mb-4">Tracklist</h3>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
            {tracks.map(t => {
              const score = draftRatings[t.trackNumber] !== undefined ? draftRatings[t.trackNumber] : 5.00;
              const isSaving = saving === t.trackNumber;
              const isSaved = savedRatings[t.trackNumber] !== undefined;
              const fromMusic = musicMatchedSet.has(t.trackNumber);

              return (
                <div key={t.id} className={`p-4 rounded-xl border ${isSaved ? "bg-emerald-500/[0.05] border-emerald-500/25" : "bg-black/20 border-white/5"}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="text-white font-bold leading-tight flex items-center gap-2 flex-wrap">
                        <span>
                          <span className="text-yellow-500 mr-2">{t.trackNumber}.</span>
                          {t.name}
                        </span>
                        {fromMusic && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-bold">
                            Desde Música
                          </span>
                        )}
                      </h4>
                      <p className="text-neutral-500 text-xs mt-1">
                        {Math.floor(t.duration_ms / 60000)}:{((t.duration_ms % 60000) / 1000).toFixed(0).padStart(2, '0')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <input 
                      type="range"
                      min="0"
                      max="10"
                      step="0.01"
                      value={score}
                      onChange={(e) => handleRatingChange(t.trackNumber, parseFloat(e.target.value))}
                      className="flex-1 accent-yellow-500 h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                    />
                    <input 
                      type="number"
                      min="0" max="10" step="0.01"
                      value={score}
                      onChange={(e) => handleRatingChange(t.trackNumber, parseFloat(e.target.value) || 0)}
                      className="w-20 font-black text-xl text-center text-white bg-black/50 border border-white/10 rounded-lg p-1 focus:outline-none focus:border-yellow-500"
                    />
                    
                    <button
                      onClick={() => saveRating(t.trackNumber)}
                      className="bg-yellow-600 hover:bg-yellow-500 text-black font-black p-2 rounded-lg transition-colors flex items-center justify-center w-10 h-10 shrink-0"
                    >
                      {isSaving ? <Check size={18} /> : '✓'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* SONIC EQUALIZER */}
      {chartData.length > 0 && (
        <div className="glass-card p-6 h-[350px] flex flex-col relative overflow-hidden group">
          <div className="absolute top-0 right-1/4 w-96 h-96 bg-yellow-500/10 blur-[100px] rounded-full pointer-events-none group-hover:bg-yellow-500/20 transition-all duration-700" />
          <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-purple-500/10 blur-[100px] rounded-full pointer-events-none group-hover:bg-purple-500/20 transition-all duration-700" />
          
          <div className="flex items-center justify-between mb-4 z-10">
            <div>
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-yellow-400"><path d="M12 2v20"/><path d="M17 7v10"/><path d="M22 10v4"/><path d="M7 10v4"/><path d="M2 14v-4"/></svg>
                Sonic Equalizer
              </h3>
              <p className="text-xs text-neutral-400 font-bold tracking-widest uppercase mt-1">Análisis de Frecuencia de Pistas</p>
            </div>
          </div>

          <div className="flex-1 z-10 w-full min-h-0 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barCategoryGap="15%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={10} tickMargin={10} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 10]} stroke="rgba(255,255,255,0.2)" fontSize={10} axisLine={false} tickLine={false} tickCount={6} />
                <Tooltip 
                  cursor={{fill: 'rgba(255,255,255,0.05)'}}
                  contentStyle={{ backgroundColor: 'rgba(0,0,0,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                />
                <Bar dataKey="score" shape={<AlbumCustomEQBar />} isAnimationActive={true} animationDuration={1500} animationEasing="ease-out">
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getColorForScore(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Heatmap 1D Strip */}
      <div className="glass-card p-6 overflow-x-auto custom-scrollbar">
        {/* Heatmap del Álbum */}
        <h3 className="text-xl font-bold text-white mb-6">Mapa de Calor del Álbum</h3>
        <div className="flex gap-2">
          {tracks.map(t => {
            const score = savedRatings[t.trackNumber];
            const bgColor = getColorForScore(score);
            return (
              <div 
                key={t.id} 
                className="flex flex-col items-center gap-2 min-w-[60px]"
                title={score !== undefined ? `${t.name}: ${score.toFixed(2)}` : t.name}
              >
                <div className="text-neutral-500 font-bold text-xs">Pista {t.trackNumber}</div>
                <div 
                  className="w-full h-10 rounded-md flex items-center justify-center font-black text-sm text-white/90 shadow-inner"
                  style={{ backgroundColor: bgColor }}
                >
                  {score !== undefined ? score.toFixed(2) : '-'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
