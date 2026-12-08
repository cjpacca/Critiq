"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Plus, Upload, Loader2, Image as ImageIcon, MapPin, Search } from "lucide-react";
import { createManualEntry } from "@/app/actions/customModules";
import { searchLocationSuggestions } from "@/app/actions/customSearch";

export interface ManualTargetOption {
  id: string;
  label: string;
  subtitlePlaceholder: string;
  color: string;
  supportsLocation?: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTarget: string;
  targets: ManualTargetOption[];
}

/**
 * Redimensiona y comprime una imagen local a JPEG pequeño (máx 480px)
 * para almacenarla de forma ultraligera sin inflar SQLite.
 */
function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 480;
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
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ManualEntryModal(props: Props) {
  if (!props.isOpen) return null;
  return <ManualEntryModalInner key={props.defaultTarget} {...props} />;
}

function ManualEntryModalInner({ onClose, defaultTarget, targets }: Props) {
  const router = useRouter();
  const [targetType, setTargetType] = useState(defaultTarget || targets[0]?.id || "anime");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [locationSuggestions, setLocationSuggestions] = useState<any[]>([]);
  const [searchingLoc, setSearchingLoc] = useState(false);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTarget = targets.find((t) => t.id === targetType) || targets[0];
  const showLocationPicker = Boolean(activeTarget?.supportsLocation || targetType === "gastronomia" || targetType === "viajes");

  const handleFindLocation = async () => {
    const q = locationQuery.trim() || title.trim();
    if (!q) return;
    setSearchingLoc(true);
    try {
      const list = await searchLocationSuggestions(q);
      setLocationSuggestions(list);
    } catch {
      setLocationSuggestions([]);
    } finally {
      setSearchingLoc(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPosterUrl(dataUrl);
    } catch {
      setError("No se pudo procesar la imagen seleccionada.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Escribe el título de la obra.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { redirectUrl } = await createManualEntry({
        targetType,
        title,
        subtitle,
        posterUrl,
        releaseDate,
        description,
        tags,
        latitude,
        longitude,
        locationName,
      });
      onClose();
      router.push(redirectUrl);
    } catch (err: any) {
      setError(err?.message || "No se pudo crear la ficha manual.");
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-xl rounded-3xl border border-cyan-400/35 bg-slate-950/95 shadow-[0_0_50px_rgba(6,182,212,0.2)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-gradient-to-r from-cyan-950/50 via-purple-950/40 to-slate-950">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Plus size={20} className="text-cyan-400" />
              Crear Ficha Manual
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Registra cualquier obra que no aparezca en las APIs y valórala al instante.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Selector de categoría/módulo */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Categoría / Módulo
            </label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Título *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nombre de la obra..."
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Creador / Autor / Artista
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder={activeTarget?.subtitlePlaceholder || "Creador, estudio o artista..."}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Año (Opcional)
              </label>
              <input
                type="text"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                placeholder="Ej. 2026"
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Etiquetas / Géneros (separadas por coma)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Ej. Sci-Fi, Indie, 2026"
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
            </div>
          </div>

          {/* Selector de ubicación en OpenStreetMap para Gastronomía / Viajes / Lugares */}
          {showLocationPicker && (
            <div className="p-3.5 rounded-2xl bg-sky-950/30 border border-sky-400/30 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <MapPin size={13} /> Ubicación en el Mapa (OpenStreetMap)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="Buscar ciudad, dirección o restaurante..."
                  className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400/50"
                />
                <button
                  type="button"
                  onClick={handleFindLocation}
                  disabled={searchingLoc}
                  className="px-3.5 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {searchingLoc ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                  Ubicar
                </button>
              </div>
              {locationName && latitude !== null && longitude !== null && (
                <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5">
                  <MapPin size={13} /> Pin fijado: {locationName} ({latitude.toFixed(4)}, {longitude.toFixed(4)})
                </div>
              )}
              {locationSuggestions.length > 0 && (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {locationSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setLocationName(s.locationName);
                        setLatitude(s.latitude);
                        setLongitude(s.longitude);
                        if (!subtitle) setSubtitle(s.locationName);
                        if (!posterUrl && s.posterUrl) setPosterUrl(s.posterUrl);
                        setLocationSuggestions([]);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg bg-slate-900/90 hover:bg-sky-500/20 border border-white/10 text-xs text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate font-semibold">{s.title}</span>
                      <span className="text-slate-400 truncate text-[11px]">{s.locationName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Portada URL o Archivo Local */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Portada (URL de imagen o subir archivo)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder="https://... o sube una imagen local"
                className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
              <label className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                <Upload size={14} />
                Subir
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            {posterUrl && (
              <div className="mt-2.5 flex items-center gap-3 p-2 rounded-xl bg-slate-900/70 border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={posterUrl} alt="Vista previa" className="w-12 h-12 rounded-lg object-cover border border-white/15" />
                <span className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <ImageIcon size={14} /> Portada lista
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Descripción breve (Opcional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Sinopsis o contexto de la obra..."
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-sm font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:brightness-110 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Crear e ir a Valorar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
