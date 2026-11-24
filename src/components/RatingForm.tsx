"use client";

import { useState } from "react";
import { Loader2, Award, Trophy, Crown } from "lucide-react";
import { useRouter } from "next/navigation";
import { saveRating } from "@/app/actions/ratings";
import { MediaType, getCategoriesForType, getMaxScoreForType, getMediaTheme } from "@/lib/categories";
import { RatingVisualization } from "./rating/RatingVisualization";
import { ExtendedStatsSection } from "./rating/ExtendedStatsSection";

interface RatingFormProps {
  type: 'movie' | 'tv' | 'track' | 'book' | 'game';
  mediaId: string;
  mediaData: any;
  initialData?: any;
}

export function RatingForm({ type, mediaId, mediaData, initialData }: RatingFormProps) {
  const router = useRouter();

  const categories = getCategoriesForType(type);
  const maxScore = getMaxScoreForType(type);
  const { accentColor, buttonColor, colorHex } = getMediaTheme(type);

  const [scores, setScores] = useState<Record<string, number>>(() => {
    if (initialData) {
      return categories.reduce(
        (acc, cat) => ({ ...acc, [cat.id]: initialData[cat.id] ?? Math.floor(cat.max / 2) }),
        {}
      );
    }
    return categories.reduce((acc, cat) => ({ ...acc, [cat.id]: Math.floor(cat.max / 2) }), {});
  });

  const [review, setReview] = useState(initialData?.review || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [extendedStats, setExtendedStats] = useState<any>({
    status: initialData?.status || "Completado",
    startDate: initialData?.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : "",
    endDate: initialData?.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : "",
    replayCount: initialData?.replayCount ?? 0,
    bingeDays: initialData?.bingeDays ?? "",
    viewingMedium: initialData?.viewingMedium || "",
    dropPoint: initialData?.dropPoint || "",
    companions: initialData?.companions || "",
    playtimeHours: initialData?.playtimeHours ?? "",
    completionTier: initialData?.completionTier || "",
    platform: initialData?.platform || "",
    difficulty: initialData?.difficulty_meta || initialData?.difficulty || "",
    achievementsPct: initialData?.achievementsPct ?? "",
    playCount: initialData?.playCount ?? "",
    bpm: initialData?.bpm ?? "",
    valence: initialData?.valence || "",
    discoveryMonth: initialData?.discoveryMonth ? new Date(initialData.discoveryMonth).toISOString().split('T')[0] : "",
    totalPages: initialData?.totalPages ?? "",
    pagesPerDay: initialData?.pagesPerDay ?? "",
    bookFormat: initialData?.bookFormat || "",
    language: initialData?.language || "",
  });

  const [showExtended, setShowExtended] = useState(false);

  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  const handleScoreChange = (id: string, val: number) => {
    setScores((prev) => ({ ...prev, [id]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveRating(type, mediaData, scores, { ...extendedStats, review });
      setIsSuccess(true);
      router.refresh();
      setTimeout(() => setIsSaving(false), 500);
      setTimeout(() => setIsSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      setIsSaving(false);
      alert("Hubo un error al guardar.");
    }
  };

  const getMedalStyles = (tier: string) => {
    if (tier === '100% / Platino') {
      return {
        Icon: Crown,
        color: 'text-cyan-100',
        bg: 'bg-gradient-to-br from-cyan-300 via-blue-500 to-purple-600',
        border: 'border-cyan-200',
        glow: 'shadow-[0_0_40px_rgba(34,211,238,0.7)] animate-pulse',
        label: 'PLATINO PERFECTO',
      };
    }
    if (tier === 'Historia + Extras') {
      return {
        Icon: Trophy,
        color: 'text-yellow-100',
        bg: 'bg-gradient-to-br from-yellow-300 via-amber-500 to-orange-600',
        border: 'border-yellow-200',
        glow: 'shadow-[0_0_25px_rgba(250,204,21,0.6)]',
        label: 'ORO (EXTRAS)',
      };
    }
    if (tier === 'Solo Historia') {
      return {
        Icon: Award,
        color: 'text-slate-100',
        bg: 'bg-gradient-to-br from-slate-300 via-slate-500 to-slate-700',
        border: 'border-slate-300',
        glow: 'shadow-[0_0_15px_rgba(148,163,184,0.4)]',
        label: 'PLATA (HISTORIA)',
      };
    }
    return null;
  };

  const medal = type === 'game' ? getMedalStyles(extendedStats.completionTier) : null;

  return (
    <form onSubmit={handleSave} className="glass-card p-8 flex flex-col gap-8">
      {/* Marcador Total */}
      <div className="flex items-center justify-between border-b border-white/10 pb-8">
        <div>
          <h3 className="text-xl font-bold text-neutral-300">Puntaje Final</h3>
          <p className="text-sm text-neutral-500">Calculado automáticamente</p>
        </div>

        {/* Medalla de Completismo (Juegos) */}
        {medal && (
          <div className="hidden sm:flex flex-col items-center justify-center animate-in zoom-in duration-500">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center border-4 ${medal.bg} ${medal.border} ${medal.glow} transition-all duration-500 hover:scale-110 cursor-pointer`}
            >
              <medal.Icon size={32} className={`${medal.color} drop-shadow-md`} />
            </div>
            <span
              className={`mt-2 text-[10px] font-black uppercase tracking-widest ${medal.color} bg-black/50 px-2 py-0.5 rounded-full border border-white/10`}
            >
              {medal.label}
            </span>
          </div>
        )}

        <div className="text-right">
          <span className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400">
            {totalScore}
          </span>
          <span className="text-2xl text-neutral-500 font-bold">/{maxScore}</span>
        </div>
      </div>

      {/* Contenedor Principal: Sliders + Gráfico de Visualización */}
      <div className="flex flex-col xl:flex-row gap-8 items-center xl:items-stretch">
        {/* Sliders de Categorías */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 w-full">
          {categories.map((cat) => (
            <div key={cat.id} className="flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <label className="text-white font-medium">{cat.label}</label>
                <span className="bg-white/10 px-3 py-1 rounded-lg text-sm font-bold font-mono text-white">
                  {scores[cat.id]} <span className="text-neutral-500 text-xs">/ {cat.max}</span>
                </span>
              </div>
              <input
                type="range"
                min="0"
                max={cat.max}
                value={scores[cat.id]}
                onChange={(e) => handleScoreChange(cat.id, parseInt(e.target.value))}
                className={`w-full ${accentColor} h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer`}
              />
            </div>
          ))}
        </div>

        {/* Componente Modular de Gráfico (Radar o Heartbeat) */}
        <RatingVisualization
          type={type}
          categories={categories}
          scores={scores}
          colorHex={colorHex}
        />
      </div>

      {/* Reseña Personal */}
      <div className="mt-4">
        <label className="text-white font-medium mb-3 block">Reseña o notas personales (Opcional)</label>
        <textarea
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Escribe lo que te pareció..."
          className="w-full glass bg-white/5 p-4 rounded-xl text-white placeholder:text-neutral-500 min-h-[120px] focus:outline-none focus:ring-2 focus:ring-white/20"
        />
      </div>

      {/* Sección Modular de Estadísticas Avanzadas */}
      <ExtendedStatsSection
        type={type}
        extendedStats={extendedStats}
        setExtendedStats={setExtendedStats}
        showExtended={showExtended}
        setShowExtended={setShowExtended}
      />

      {isSuccess && (
        <div className="mt-4 p-4 rounded-xl bg-green-500/20 border border-green-500 text-green-400 text-center font-bold">
          ¡Valoración guardada correctamente!
        </div>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className={`w-full py-5 rounded-2xl bg-gradient-to-r ${buttonColor} text-white font-bold text-lg hover:shadow-lg hover:-translate-y-1 transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {isSaving ? <Loader2 className="animate-spin" /> : "Guardar Valoración"}
      </button>
    </form>
  );
}
