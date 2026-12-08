"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Loader2, Pencil, Trash2, Upload, User as UserIcon, X } from "lucide-react";
import { updateUserProfile } from "@/app/actions/users";

interface ProfileHeaderEditorProps {
  initialUsername: string;
  initialAvatarUrl: string | null;
  level: number;
  totalRatings: number;
}

function resizeImageToDataUrl(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer el archivo de imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("El archivo seleccionado no es una imagen válida."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);
        const outSize = Math.min(maxSize, side);
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        const webp = canvas.toDataURL("image/webp", 0.86);
        resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileHeaderEditor({
  initialUsername,
  initialAvatarUrl,
  level,
  totalRatings,
}: ProfileHeaderEditorProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState(initialUsername);
  const [avatarUrl, setAvatarUrl] = useState<string>(initialAvatarUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 320);
      setAvatarUrl(dataUrl);
      if (!isEditing) setIsEditing(true);
    } catch (err: any) {
      setError(err?.message || "No se pudo cargar la imagen.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await updateUserProfile({
        username,
        avatarUrl: avatarUrl.trim() || null,
      });
      setIsEditing(false);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
      router.replace(`/user/${encodeURIComponent(res.user.username)}`);
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "No se pudo actualizar el perfil.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setUsername(initialUsername);
    setAvatarUrl(initialAvatarUrl || "");
    setError(null);
    setIsEditing(false);
  };

  return (
    <div className="mb-12">
      <div className="relative">
        <div className="h-44 w-full bg-gradient-to-r from-blue-600/30 via-purple-600/30 to-pink-600/30 rounded-3xl border border-white/10" />

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-6 sm:px-8 -mt-14 relative z-10">
          <div className="flex items-end gap-5">
            {/* Avatar con acceso directo a subir foto */}
            <div className="relative group shrink-0">
              <div className="w-28 h-28 rounded-2xl bg-slate-950 border-4 border-slate-950 shadow-2xl flex items-center justify-center overflow-hidden relative">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 opacity-85" />
                    <UserIcon size={52} className="text-white relative z-10" />
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-1 rounded-xl bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-[11px] font-bold cursor-pointer"
                title="Cambiar foto de perfil"
              >
                <Camera size={20} />
                <span>Foto</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="pb-1">
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                {initialUsername}
              </h1>
              <p className="text-neutral-400 font-medium mt-1 text-sm">
                Crítico Nivel {level} · {totalRatings} valoraciones registradas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pb-1">
            {savedOk && (
              <span className="text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1">
                <Check size={14} /> Perfil guardado
              </span>
            )}
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Pencil size={14} />
                Editar perfil
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Panel de edición de nombre y foto */}
      {isEditing && (
        <form
          onSubmit={handleSave}
          className="mt-6 glass-card p-6 border border-indigo-500/35 bg-slate-950/80 space-y-5 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white">Editar Perfil</h2>
            <button
              type="button"
              onClick={handleCancel}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              aria-label="Cerrar editor"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Nombre de usuario
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={2}
                maxLength={36}
                required
                placeholder="Tu nombre de crítico..."
                className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-indigo-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Foto de perfil
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload size={14} />
                  Subir desde tu PC
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl("")}
                    className="px-3.5 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Quitar foto
                  </button>
                )}
              </div>
              <input
                type="url"
                value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="O pega una URL de imagen (https://...)"
                className="mt-2.5 w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/30 px-3.5 py-2 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:brightness-110 text-white text-xs font-black flex items-center gap-2 transition-all shadow-lg cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Guardar cambios
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
