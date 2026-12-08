"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";

export function CommunityStatsPanel({ stats, type }: { stats: any; type: string }) {
  const [open, setOpen] = useState(false);

  if (!stats) return null;
  const { base, advanced } = stats;

  return (
    <div className="mt-6 bg-black/40 border border-white/10 rounded-2xl p-5">
      <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
        <BarChart3 size={18} className="text-yellow-500" />
        Resumen de Registro
      </h3>

      <div className="grid grid-cols-2 gap-3 mb-2">
        <div className="bg-white/5 p-3.5 rounded-xl border border-white/5">
          <p className="text-neutral-400 text-[11px] font-bold uppercase mb-1">Tu Nota</p>
          <p className="text-2xl font-black text-white">
            {base._avg?.totalScore?.toFixed(0) || 0}{" "}
            <span className="text-xs text-neutral-500">/{type === "game" ? 1500 : 1000}</span>
          </p>
        </div>

        {type === "game" && base._avg?.playtimeHours && (
          <div className="bg-white/5 p-3.5 rounded-xl border border-white/5">
            <p className="text-neutral-400 text-[11px] font-bold uppercase mb-1">Tiempo Jugado</p>
            <p className="text-2xl font-black text-green-400">
              {base._avg.playtimeHours.toFixed(1)} <span className="text-xs text-neutral-500">h</span>
            </p>
          </div>
        )}
        {(type === "tv" || type === "movie") && base._avg?.bingeDays && (
          <div className="bg-white/5 p-3.5 rounded-xl border border-white/5">
            <p className="text-neutral-400 text-[11px] font-bold uppercase mb-1">Días de Maratón</p>
            <p className="text-2xl font-black text-blue-400">
              {base._avg.bingeDays.toFixed(1)} <span className="text-xs text-neutral-500">días</span>
            </p>
          </div>
        )}
        {type === "book" && base._avg?.totalPages && (
          <div className="bg-white/5 p-3.5 rounded-xl border border-white/5">
            <p className="text-neutral-400 text-[11px] font-bold uppercase mb-1">Páginas</p>
            <p className="text-2xl font-black text-orange-400">
              {base._avg.totalPages.toFixed(0)} <span className="text-xs text-neutral-500">pgs</span>
            </p>
          </div>
        )}
      </div>

      {advanced && Object.keys(advanced).length > 0 && (
        <div className="mt-3 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="w-full flex justify-between items-center text-xs font-bold text-neutral-400 hover:text-white transition-colors"
          >
            Ver Detalles Extra {open ? "↑" : "↓"}
          </button>

          {open && (
            <div className="mt-3 grid grid-cols-2 gap-3 animate-fade-in">
              {type === "game" && (
                <>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Horas</span>
                    <span className="text-white font-bold text-sm">{advanced.maxPlaytime?.toFixed(1) || "-"} h</span>
                  </div>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Logros</span>
                    <span className="text-white font-bold text-sm">{advanced.avgAchievements?.toFixed(1) || "-"} %</span>
                  </div>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Plataforma</span>
                    <span className="text-white font-bold text-sm">{advanced.topPlatform || "-"}</span>
                  </div>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Completado</span>
                    <span className="text-white font-bold text-sm">{advanced.topTier || "-"}</span>
                  </div>
                </>
              )}
              {type === "tv" && (
                <>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Días de Binge</span>
                    <span className="text-white font-bold text-sm">{advanced.maxBingeDays || "-"}</span>
                  </div>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Medio</span>
                    <span className="text-white font-bold text-sm">{advanced.topPlatform || "-"}</span>
                  </div>
                </>
              )}
              {type === "movie" && (
                <div className="bg-black/50 p-3 rounded-lg">
                  <span className="text-[11px] text-neutral-500 block">Medio</span>
                  <span className="text-white font-bold text-sm">{advanced.topPlatform || "-"}</span>
                </div>
              )}
              {type === "book" && (
                <>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Páginas/Día</span>
                    <span className="text-white font-bold text-sm">{advanced.maxPagesPerDay?.toFixed(1) || "-"}</span>
                  </div>
                  <div className="bg-black/50 p-3 rounded-lg">
                    <span className="text-[11px] text-neutral-500 block">Formato</span>
                    <span className="text-white font-bold text-sm">{advanced.topFormat || "-"}</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
