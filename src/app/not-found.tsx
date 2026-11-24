import Link from "next/link";
import { Compass, Search, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 animate-in fade-in duration-500">
      <div className="glass-card max-w-lg w-full p-8 text-center border border-white/10 shadow-2xl flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-blue-400 mb-6 shadow-inner">
          <Compass size={32} />
        </div>

        <span className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 mb-2 font-mono">
          404
        </span>
        <h2 className="text-2xl font-bold text-white mb-2">Contenido no encontrado</h2>
        <p className="text-neutral-400 text-sm mb-8 leading-relaxed">
          La obra, usuario o página que estás buscando no existe en la base de datos o ha sido movida.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 w-full">
          <Link
            href="/search"
            className="flex-1 py-3 px-5 rounded-xl bg-white text-black font-bold flex items-center justify-center gap-2 hover:bg-neutral-200 transition-all active:scale-95 shadow-lg"
          >
            <Search size={18} />
            Buscar Obras
          </Link>
          <Link
            href="/"
            className="flex-1 py-3 px-5 rounded-xl bg-white/5 border border-white/10 text-white font-bold flex items-center justify-center gap-2 hover:bg-white/10 transition-all active:scale-95"
          >
            <Home size={18} />
            Ir al Inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
