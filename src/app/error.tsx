"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronUp } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    console.error("Critical Application Error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 animate-in fade-in duration-500">
      <div className="glass-card max-w-lg w-full p-8 text-center border border-red-500/20 shadow-[0_0_50px_rgba(239,68,68,0.15)] flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mb-6 shadow-inner">
          <AlertTriangle size={32} />
        </div>

        <h2 className="text-2xl font-black text-white mb-2">Algo no salió como se esperaba</h2>
        <p className="text-neutral-400 text-sm mb-6 leading-relaxed">
          Ha ocurrido un error inesperado al cargar esta sección. Puedes intentar recargarla o regresar a la pantalla principal.
        </p>

        {error.message && (
          <div className="w-full mb-6">
            <button
              type="button"
              onClick={() => setShowDetails(!showDetails)}
              className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center justify-center gap-1 mx-auto font-mono transition-colors"
            >
              {showDetails ? "Ocultar detalles técnicos" : "Ver detalles técnicos"}
              {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showDetails && (
              <div className="mt-3 p-3 bg-black/60 rounded-xl border border-white/5 text-left font-mono text-xs text-red-300/80 break-all max-h-40 overflow-y-auto custom-scrollbar">
                {error.message}
                {error.digest && <div className="text-[10px] text-neutral-500 mt-2">Digest: {error.digest}</div>}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 w-full">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 py-3 px-5 rounded-xl bg-white text-black font-bold flex items-center justify-center gap-2 hover:bg-neutral-200 transition-all active:scale-95 shadow-lg"
          >
            <RefreshCw size={18} />
            Reintentar
          </button>
          <Link
            href="/"
            className="flex-1 py-3 px-5 rounded-xl bg-white/5 border border-white/10 text-white font-bold flex items-center justify-center gap-2 hover:bg-white/10 transition-all active:scale-95"
          >
            <Home size={18} />
            Inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
