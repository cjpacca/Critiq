"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, AlertTriangle, ChevronDown, ChevronUp, Upload, Image as ImageIcon } from "lucide-react";
import type { CustomModuleDTO, CustomSearchResultItem } from "@/lib/customModules";
import { saveCustomRating, deleteCustomRating } from "@/app/actions/customModules";
import { getColorForScore } from "@/lib/colors";
import { RatingVisualization } from "@/components/rating/RatingVisualization";

interface InitialCustomRating {
  scores: Record<string, number>;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  replayCount?: number | null;
  review?: string | null;
}

interface Props {
  module: CustomModuleDTO;
  itemData: CustomSearchResultItem;
  initialRating: InitialCustomRating | null;
}

export function CustomRatingForm({ module, itemData, initialRating }: Props) {
  const router = useRouter();
  const categories = module.categories;
  const maxScore = module.maxScore;

  const [scores, setScores] = useState<Record<string, number>>(() =>
    categories.reduce(
      (acc, cat) => ({
        ...acc,
        [cat.id]: initialRating?.scores?.[cat.id] ?? Math.floor(cat.max / 2),
      }),
      {}
    )
  );

  const [review, setReview] = useState(initialRating?.review || "");
  const [status, setStatus] = useState(initialRating?.status || "Completado");
  const [startDate, setStartDate] = useState(initialRating?.startDate || "");
  const [endDate, setEndDate] = useState(initialRating?.endDate || "");
  const [replayCount, setReplayCount] = useState<number>(initialRating?.replayCount ?? 0);
  const [customPoster, setCustomPoster] = useState<string>(itemData.posterUrl || "");
  const [showMeta, setShowMeta] = useState(false);

  const [hasExisting, setHasExisting] = useState(Boolean(initialRating));
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const liveScoreColor = getColorForScore(totalScore, maxScore);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 600;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setCustomPoster(canvas.toDataURL("image/jpeg", 0.82));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setIsDeleted(false);
    setConfirmDelete(false);
    try {
      await saveCustomRating(
        module.slug,
        { ...itemData, posterUrl: customPoster || itemData.posterUrl },
        scores,
        {
          status,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          replayCount,
          review,
        }
      );
      setHasExisting(true);
      setIsSuccess(true);
      router.refresh();
      setTimeout(() => setIsSaving(false), 400);
      setTimeout(() => setIsSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      setIsSaving(false);
      alert("Hubo un error al guardar la valoración.");
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteCustomRating(module.slug, itemData.externalId);
      setHasExisting(false);
      setConfirmDelete(false);
      setIsSuccess(false);
      setIsDeleted(true);
      setScores(
        categories.reduce((acc, cat) => ({ ...acc, [cat.id]: Math.floor(cat.max / 2) }), {})
      );
      setReview("");
      router.refresh();
      setTimeout(() => setIsDeleted(false), 4000);
    } catch (err) {
      console.error(err);
      alert("Error al eliminar la valoración.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="glass-card p-8 flex flex-col gap-8 border"
      style={{
        borderColor: `${module.colorHex}45`,
        background: `linear-gradient(155deg, ${module.colorHex}14 0%, rgba(10,14,28,0.88) 45%, rgba(6,8,18,0.92) 100%)`,
      }}
    >
      {/* Marcador Total */}
      <div className="flex items-center justify-between border-b border-white/10 pb-8">
        <div>
          <h3 className="text-xl font-bold text-slate-200">Puntaje Final</h3>
          <p className="text-sm text-slate-400">Calculado automáticamente</p>
        </div>
        <div className="text-right">
          <span
            className="text-6xl font-black font-mono transition-colors duration-300"
            style={{
              color: liveScoreColor,
              textShadow: `0 0 28px ${getColorForScore(totalScore, maxScore, 0.35)}`,
            }}
          >
            {totalScore}
          </span>
          <span className="text-2xl text-slate-400 font-bold">/{maxScore}</span>
        </div>
      </div>

      {/* Sliders + Radar Chart */}
      <div className="flex flex-col xl:flex-row gap-8 items-center xl:items-stretch">
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 w-full">
          {categories.map((cat) => {
            const val = scores[cat.id] ?? 0;
            const catColor = getColorForScore(val, cat.max);
            return (
              <div key={cat.id} className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <label className="text-slate-100 font-semibold">{cat.label}</label>
                  <span
                    className="px-3 py-1 rounded-lg text-sm font-bold font-mono border bg-slate-950/70"
                    style={{ color: catColor, borderColor: getColorForScore(val, cat.max, 0.45) }}
                  >
                    {val} <span className="text-slate-400 text-xs">/ {cat.max}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={cat.max}
                  value={val}
                  onChange={(e) =>
                    setScores((prev) => ({ ...prev, [cat.id]: parseInt(e.target.value, 10) }))
                  }
                  style={{ accentColor: module.colorHex }}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            );
          })}
        </div>

        <RatingVisualization
          type="movie"
          categories={categories}
          scores={scores}
          colorHex={module.colorHex}
        />
      </div>

      {/* Foto propia (ideal para Gastronomía, Viajes o fichas sin portada) */}
      {(module.provider === "osm_places" || module.provider === "manual" || !itemData.posterUrl) && (
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {customPoster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={customPoster} alt="Foto propia" className="w-12 h-12 rounded-xl object-cover border border-white/15" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-slate-400">
                <ImageIcon size={20} />
              </div>
            )}
            <div>
              <div className="text-sm font-bold text-white">Foto de tu experiencia (Opcional)</div>
              <div className="text-xs text-slate-400">Sube una foto del plato, restaurante o paisaje desde tu equipo.</div>
            </div>
          </div>
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer shrink-0">
            <Upload size={14} />
            {customPoster ? "Cambiar foto" : "Subir foto"}
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
          </label>
        </div>
      )}

      {/* Reseña */}
      <div>
        <label className="text-white font-medium mb-3 block">Reseña o notas personales (Opcional)</label>
        <textarea
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Escribe lo que te pareció..."
          className="w-full glass bg-slate-900/60 p-4 rounded-xl text-white placeholder:text-slate-500 min-h-[120px] focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
        />
      </div>

      {/* Metadatos colapsables */}
      <div className="border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={() => setShowMeta(!showMeta)}
          className="flex items-center justify-between w-full text-sm font-bold text-slate-300 hover:text-white cursor-pointer"
        >
          <span>Metadatos de consumo (Estado, Fechas, Revisitado)</span>
          {showMeta ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showMeta && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4 animate-in fade-in duration-200">
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="Completado">Completado</option>
                <option value="En curso">En curso</option>
                <option value="Planeado">Planeado</option>
                <option value="Abandonado">Abandonado</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Inicio</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Fin</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Veces revisitado</label>
              <input
                type="number"
                min={0}
                value={replayCount}
                onChange={(e) => setReplayCount(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        )}
      </div>

      {isSuccess && (
        <div className="p-4 rounded-xl bg-green-500/20 border border-green-500 text-green-400 text-center font-bold">
          ¡Valoración guardada correctamente!
        </div>
      )}

      {isDeleted && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-center font-bold">
          Valoración eliminada correctamente.
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="submit"
          disabled={isSaving || isDeleting}
          className="w-full py-5 rounded-2xl text-white font-bold text-lg hover:brightness-110 hover:-translate-y-0.5 transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer shadow-lg"
          style={{ background: `linear-gradient(90deg, ${module.colorHex}, #6366f1)` }}
        >
          {isSaving ? <Loader2 className="animate-spin" /> : hasExisting ? "Actualizar Valoración" : "Guardar Valoración"}
        </button>

        {hasExisting && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            disabled={isSaving || isDeleting}
            className="w-full py-3.5 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trash2 size={16} />
            Eliminar Valoración
          </button>
        )}

        {hasExisting && confirmDelete && (
          <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-red-200 text-sm">
              <AlertTriangle size={20} className="text-red-400 shrink-0" />
              <span>¿Seguro que quieres eliminar esta valoración?</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-neutral-200 text-sm font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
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
