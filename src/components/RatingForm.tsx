"use client";

import { useState } from "react";
import { Loader2, Award, Trophy, Crown, Trash2, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { saveRating, deleteRating } from "@/app/actions/ratings";
import { getCategoriesForType, getMaxScoreForType, getMediaTheme, type Category } from "@/lib/categories";
import { getColorForScore } from "@/lib/colors";
import { RatingVisualization } from "./rating/RatingVisualization";
import { ExtendedStatsSection } from "./rating/ExtendedStatsSection";

interface RatingFormProps {
  type: 'movie' | 'tv' | 'track' | 'album' | 'book' | 'game';
  mediaId: string;
  mediaData: any;
  initialData?: any;
  customCategories?: Category[];
  customColorHex?: string;
}

export function RatingForm({
  type,
  mediaId,
  mediaData,
  initialData,
  customCategories,
  customColorHex,
}: RatingFormProps) {
  const router = useRouter();

  const categories = customCategories && customCategories.length > 0 ? customCategories : getCategoriesForType(type);
  const maxScore = customCategories && customCategories.length > 0
    ? customCategories.reduce((acc, c) => acc + c.max, 0)
    : getMaxScoreForType(type);
  const baseTheme = getMediaTheme(type);
  const colorHex = customColorHex || baseTheme.colorHex;
  const buttonColor = baseTheme.buttonColor;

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
  const [hasExistingRating, setHasExistingRating] = useState(Boolean(initialData));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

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
    bpm: initialData?.bpm ?? (type === 'track' && mediaData?.bpm ? mediaData.bpm : ""),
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
    setIsDeleted(false);
    setConfirmDelete(false);
    try {
      await saveRating(type, mediaData, scores, { ...extendedStats, review });
      setHasExistingRating(true);
      setIsSuccess(true);
      router.refresh();
      setTimeout(() => setIsSaving(false), 500);
      setTimeout(() => setIsSuccess(false), 4000);
    } catch (err: any) {
      console.error(err);
      setIsSaving(false);
      alert(err?.message || "Hubo un error al guardar.");
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteRating(type, mediaId, mediaData);
      setHasExistingRating(false);
      setConfirmDelete(false);
      setIsSuccess(false);
      setIsDeleted(true);
      setScores(
        categories.reduce((acc, cat) => ({ ...acc, [cat.id]: Math.floor(cat.max / 2) }), {})
      );
      setReview("");
      setExtendedStats({
        status: "Completado",
        startDate: "",
        endDate: "",
        replayCount: 0,
        bingeDays: "",
        viewingMedium: "",
        dropPoint: "",
        companions: "",
        playtimeHours: "",
        completionTier: "",
        platform: "",
        difficulty: "",
        achievementsPct: "",
        playCount: "",
        bpm: type === 'track' && mediaData?.bpm ? mediaData.bpm : "",
        valence: "",
        discoveryMonth: "",
        totalPages: "",
        pagesPerDay: "",
        bookFormat: "",
        language: "",
      });
      router.refresh();
      setTimeout(() => setIsDeleted(false), 4000);
    } catch (err) {
      console.error(err);
      alert("Hubo un error al eliminar la valoración.");
    } finally {
      setIsDeleting(false);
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
  const liveScoreColor = getColorForScore(totalScore, maxScore);

  return (
    <form
      onSubmit={handleSave}
      className="glass-card p-8 flex flex-col gap-8 border"
      style={{
        borderColor: `${colorHex}40`,
        background: `linear-gradient(155deg, ${colorHex}12 0%, rgba(10,14,28,0.85) 45%, rgba(6,8,18,0.9) 100%)`,
      }}
    >
      {/* Marcador Total */}
      <div className="flex items-center justify-between border-b border-white/10 pb-8">
        <div>
          <h3 className="text-xl font-bold text-slate-200">Puntaje Final</h3>
          <p className="text-sm text-slate-400">Calculado automáticamente</p>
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
          <span
            className="text-6xl font-black font-mono transition-colors duration-300"
            style={{ color: liveScoreColor, textShadow: `0 0 28px ${getColorForScore(totalScore, maxScore, 0.35)}` }}
          >
            {totalScore}
          </span>
          <span className="text-2xl text-slate-400 font-bold">/{maxScore}</span>
        </div>
      </div>

      {/* Contenedor Principal: Sliders + Gráfico de Visualización */}
      <div className="flex flex-col xl:flex-row gap-8 items-center xl:items-stretch">
        {/* Sliders de Categorías */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 w-full">
          {categories.map((cat) => {
            const catColor = getColorForScore(scores[cat.id], cat.max);
            return (
              <div key={cat.id} className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <label className="text-slate-100 font-semibold">{cat.label}</label>
                  <span
                    className="px-3 py-1 rounded-lg text-sm font-bold font-mono border bg-slate-950/70"
                    style={{ color: catColor, borderColor: getColorForScore(scores[cat.id], cat.max, 0.45) }}
                  >
                    {scores[cat.id]} <span className="text-slate-400 text-xs">/ {cat.max}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={cat.max}
                  value={Math.min(cat.max, scores[cat.id] ?? 0)}
                  onChange={(e) => handleScoreChange(cat.id, parseInt(e.target.value))}
                  style={{ accentColor: colorHex }}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            );
          })}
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

      {isDeleted && (
        <div className="mt-4 p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-center font-bold">
          Valoración eliminada correctamente.
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="submit"
          disabled={isSaving || isDeleting}
          className={`w-full py-5 rounded-2xl ${customColorHex ? "" : `bg-gradient-to-r ${buttonColor}`} text-white font-bold text-lg hover:shadow-lg hover:brightness-110 hover:-translate-y-0.5 transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer`}
          style={customColorHex ? { background: `linear-gradient(90deg, ${colorHex}, #6366f1)` } : undefined}
        >
          {isSaving ? <Loader2 className="animate-spin" /> : hasExistingRating ? "Actualizar Valoración" : "Guardar Valoración"}
        </button>

        {hasExistingRating && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            disabled={isSaving || isDeleting}
            className="w-full py-3.5 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 size={16} />
            Eliminar Valoración
          </button>
        )}

        {hasExistingRating && confirmDelete && (
          <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-3 text-red-200 text-sm">
              <AlertTriangle size={20} className="text-red-400 shrink-0" />
              <span>¿Seguro que quieres eliminar esta valoración? Se quitará de tus rankings y estadísticas.</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={isDeleting}
                className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-neutral-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                Sí, eliminar
              </button>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
