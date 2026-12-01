"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { searchMedia } from "@/app/actions/tmdb";
import { searchMusic, searchAlbums } from "@/app/actions/music";
import { searchBooks } from "@/app/actions/books";
import { searchGames } from "@/app/actions/games";
import { Search, Loader2, Film, Tv, Gamepad2, BookOpen, Music, Disc, Popcorn, AlertCircle } from "lucide-react";

export type SearchFilter = "multi" | "movie" | "tv" | "track" | "book" | "game" | "album";

interface SearchUIProps {
  initialQuery?: string;
  initialFilter?: SearchFilter;
}

const FILTER_OPTIONS: {
  id: SearchFilter;
  label: string;
  icon: any;
  color: string;
  bg: string;
  active: string;
}[] = [
  { id: "multi", label: "Cine & TV", icon: Popcorn, color: "text-purple-400", bg: "hover:bg-purple-500/20 hover:border-purple-500/50", active: "bg-purple-500/20 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]" },
  { id: "movie", label: "Películas", icon: Film, color: "text-pink-400", bg: "hover:bg-pink-500/20 hover:border-pink-500/50", active: "bg-pink-500/20 border-pink-500 shadow-[0_0_15px_rgba(236,72,153,0.4)]" },
  { id: "tv", label: "Series", icon: Tv, color: "text-blue-400", bg: "hover:bg-blue-500/20 hover:border-blue-500/50", active: "bg-blue-500/20 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.4)]" },
  { id: "game", label: "Juegos", icon: Gamepad2, color: "text-green-400", bg: "hover:bg-green-500/20 hover:border-green-500/50", active: "bg-green-500/20 border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)]" },
  { id: "book", label: "Libros", icon: BookOpen, color: "text-orange-400", bg: "hover:bg-orange-500/20 hover:border-orange-500/50", active: "bg-orange-500/20 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)]" },
  { id: "track", label: "Canciones", icon: Music, color: "text-yellow-400", bg: "hover:bg-yellow-500/20 hover:border-yellow-500/50", active: "bg-yellow-500/20 border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.4)]" },
  { id: "album", label: "Álbumes", icon: Disc, color: "text-amber-400", bg: "hover:bg-amber-500/20 hover:border-amber-500/50", active: "bg-amber-500/20 border-amber-500 shadow-[0_0_15px_rgba(251,191,36,0.4)]" },
];

export function SearchUI({ initialQuery = "", initialFilter = "multi" }: SearchUIProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const searchSeqRef = useRef(0);

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<SearchFilter>(initialFilter);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // Algunos tipos/estados no soportan setSelectionRange
        }
      }
    });
  }, []);

  const syncUrlParams = useCallback((searchTerm: string, activeFilter: SearchFilter) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set("q", searchTerm.trim());
    if (activeFilter !== "multi" || searchTerm.trim()) params.set("filter", activeFilter);
    const qs = params.toString();
    const nextUrl = qs ? `/search?${qs}` : "/search";
    window.history.replaceState(window.history.state, "", nextUrl);
  }, []);

  // Auto-focus inmediato al entrar a la pestaña de Buscar
  useEffect(() => {
    focusInput();
    const timer = setTimeout(focusInput, 80);
    return () => clearTimeout(timer);
  }, [focusInput]);

  // Si el usuario empieza a teclear estando en /search sin foco en el input, enfocar automáticamente
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (active) {
        const tag = active.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || active.isContentEditable) return;
        if ((tag === "BUTTON" || tag === "A") && (e.key === " " || e.key === "Enter")) return;
      }
      if (e.key.length === 1 && e.key !== " ") {
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const executeSearch = useCallback(async (searchTerm: string, activeFilter: SearchFilter) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    const seq = ++searchSeqRef.current;
    setLoading(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      let formattedData: any[] = [];

      if (activeFilter === "track") {
        const rawMusic = await searchMusic(trimmed);
        formattedData = rawMusic
          .map((item: any) => ({
            id: item.id,
            title: item.name,
            subtitle: item.artists?.map((a: any) => a.name).join(", "),
            poster: item.album?.images?.[0]?.url,
            type: "track",
          }))
          .filter((x: any) => x.poster);
      } else if (activeFilter === "album") {
        const rawAlbums = await searchAlbums(trimmed);
        formattedData = rawAlbums
          .map((item: any) => ({
            id: item.id,
            title: item.name,
            subtitle: item.artists?.map((a: any) => a.name).join(", "),
            poster: item.album?.images?.[0]?.url,
            type: "album",
          }))
          .filter((x: any) => x.poster);
      } else if (activeFilter === "book") {
        const rawBooks = await searchBooks(trimmed);
        formattedData = rawBooks
          .map((item: any) => ({
            id: item.id,
            title: item.title,
            subtitle: item.author,
            poster: item.poster,
            type: "book",
          }))
          .filter((x: any) => x.poster);
      } else if (activeFilter === "game") {
        const rawGames = await searchGames(trimmed);
        formattedData = rawGames
          .map((item: any) => ({
            id: item.id,
            title: item.title,
            poster: item.poster,
            type: "game",
          }))
          .filter((x: any) => x.poster);
      } else {
        const rawTMDB = await searchMedia(trimmed, activeFilter);
        formattedData = rawTMDB
          .map((item: any) => ({
            id: item.id,
            title: item.title || item.name,
            poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
            type: item.media_type || (item.first_air_date ? "tv" : "movie"),
          }))
          .filter((x: any) => x.poster);
      }

      if (seq === searchSeqRef.current) {
        setResults(formattedData);
      }
    } catch (error) {
      console.error("SearchUI error:", error);
      if (seq === searchSeqRef.current) {
        setSearchError(
          "No se pudieron obtener resultados para esta búsqueda. Comprueba tu conexión a internet o intenta con otro término."
        );
      }
    } finally {
      if (seq === searchSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Restaurar resultados automáticamente al volver con el botón "Volver" si la URL trae ?q=...
  useEffect(() => {
    if (initialQuery.trim().length > 0) {
      executeSearch(initialQuery, initialFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterClick = (nextFilter: SearchFilter) => {
    setFilter(nextFilter);
    focusInput();
    if (query.trim().length > 0) {
      syncUrlParams(query, nextFilter);
      executeSearch(query, nextFilter);
    } else {
      syncUrlParams("", nextFilter);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    syncUrlParams(trimmed, filter);
    await executeSearch(trimmed, filter);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 mb-12">
        {/* Alerta de Error Amigable */}
        {searchError && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <AlertCircle size={20} className="text-red-400 flex-shrink-0" />
              <p className="text-sm font-medium">{searchError}</p>
            </div>
            <button
              type="button"
              onClick={() => setSearchError(null)}
              className="text-xs uppercase font-bold text-red-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Barra de Búsqueda Fluida */}
        <form onSubmit={handleSearch} className="flex gap-4">
          <div className="relative flex-1 group">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-purple-300/70 group-focus-within:text-cyan-300 transition-colors" size={24} />
            <input
              ref={inputRef}
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="¿Qué quieres valorar hoy?..."
              className="w-full bg-slate-900/75 border border-purple-400/25 pl-16 pr-6 py-5 rounded-3xl text-xl text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400/50 focus:bg-slate-900/95 transition-all shadow-xl"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500 text-white px-10 py-5 rounded-3xl font-black text-lg hover:brightness-110 hover:scale-105 active:scale-95 transition-all shadow-[0_0_24px_rgba(99,102,241,0.35)] flex items-center justify-center min-w-[140px] cursor-pointer"
          >
            {loading ? <Loader2 className="animate-spin" size={28} /> : "Buscar"}
          </button>
        </form>

        {/* Filtros Interactivos Tipo Píldora */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-neutral-500 mr-2 uppercase tracking-wider">Filtrar por:</span>
          {FILTER_OPTIONS.map((cat) => {
            const Icon = cat.icon;
            const isActive = filter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleFilterClick(cat.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border border-white/5 transition-all font-bold cursor-pointer ${isActive ? cat.active + " " + cat.color : "bg-white/5 text-neutral-400 " + cat.bg}`}
              >
                <Icon size={16} className={isActive ? cat.color : ""} />
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resultados de Búsqueda */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {results.map((item) => (
          <Link key={`${item.type}-${item.id}`} href={`/rate/${item.type}/${item.id}`} className="group relative block cursor-pointer">
            <div className={`relative ${item.type === "track" || item.type === "album" ? "aspect-square" : "aspect-[2/3]"} rounded-2xl overflow-hidden glass border border-white/5 mb-3`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.poster}
                alt={item.title}
                className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-110 group-hover:opacity-40"
              />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/40">
                <span className="bg-white text-black font-bold py-2 px-4 rounded-full shadow-lg transform scale-90 group-hover:scale-105 transition-transform">
                  Valorar
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-white font-bold text-sm truncate" title={item.title}>{item.title}</h3>
              {item.subtitle && (
                <p className="text-neutral-400 text-xs truncate" title={item.subtitle}>{item.subtitle}</p>
              )}
              <p className="text-neutral-500 text-xs uppercase tracking-wider">
                {item.type === "movie" ? "Película" : item.type === "tv" ? "Serie" : item.type === "book" ? "Libro" : item.type === "game" ? "Videojuego" : item.type === "album" ? "Álbum" : "Canción"}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {results.length === 0 && !loading && (
        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-2xl p-12 opacity-50">
          <Search size={48} className="mb-4 text-neutral-500" />
          <p className="text-neutral-400">
            {hasSearched
              ? `No se encontraron resultados para "${query.trim()}" en esta categoría.`
              : "Busca tus medios favoritos para empezar a rankearlos."}
          </p>
        </div>
      )}
    </div>
  );
}
