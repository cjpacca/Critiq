"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { searchMedia } from "@/app/actions/tmdb";
import { searchMusic, searchAlbums } from "@/app/actions/music";
import { searchBooks } from "@/app/actions/books";
import { searchGames } from "@/app/actions/games";
import { searchCustomProvider } from "@/app/actions/customSearch";
import type { CustomModuleDTO } from "@/lib/customModules";
import { ModuleIcon } from "@/components/ModuleIcon";
import { ManualEntryModal, type ManualTargetOption } from "@/components/ManualEntryModal";
import { Search, Loader2, Film, Tv, Gamepad2, BookOpen, Music, Disc, Popcorn, AlertCircle, Plus } from "lucide-react";

export type SearchFilter = string; // "multi" | "movie" | "tv" | "track" | "book" | "game" | "album" | `custom:${slug}`

interface SearchUIProps {
  initialQuery?: string;
  initialFilter?: SearchFilter;
  customModules?: CustomModuleDTO[];
}

const CLASSIC_FILTER_OPTIONS = [
  { id: "multi", label: "Cine & TV", icon: Popcorn, color: "text-purple-400", bg: "hover:bg-purple-500/20 hover:border-purple-500/50", active: "bg-purple-500/20 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]" },
  { id: "movie", label: "Películas", icon: Film, color: "text-pink-400", bg: "hover:bg-pink-500/20 hover:border-pink-500/50", active: "bg-pink-500/20 border-pink-500 shadow-[0_0_15px_rgba(236,72,153,0.4)]" },
  { id: "tv", label: "Series", icon: Tv, color: "text-blue-400", bg: "hover:bg-blue-500/20 hover:border-blue-500/50", active: "bg-blue-500/20 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.4)]" },
  { id: "game", label: "Juegos", icon: Gamepad2, color: "text-green-400", bg: "hover:bg-green-500/20 hover:border-green-500/50", active: "bg-green-500/20 border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)]" },
  { id: "book", label: "Libros", icon: BookOpen, color: "text-orange-400", bg: "hover:bg-orange-500/20 hover:border-orange-500/50", active: "bg-orange-500/20 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)]" },
  { id: "track", label: "Canciones", icon: Music, color: "text-yellow-400", bg: "hover:bg-yellow-500/20 hover:border-yellow-500/50", active: "bg-yellow-500/20 border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.4)]" },
  { id: "album", label: "Álbumes", icon: Disc, color: "text-amber-400", bg: "hover:bg-amber-500/20 hover:border-amber-500/50", active: "bg-amber-500/20 border-amber-500 shadow-[0_0_15px_rgba(251,191,36,0.4)]" },
];

export function SearchUI({
  initialQuery = "",
  initialFilter = "multi",
  customModules = [],
}: SearchUIProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const searchSeqRef = useRef(0);

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<SearchFilter>(initialFilter);
  const [manualOpen, setManualOpen] = useState(false);

  const customModuleBySlug = useMemo(() => {
    const map = new Map<string, CustomModuleDTO>();
    for (const m of customModules) map.set(m.slug, m);
    return map;
  }, [customModules]);

  const manualTargets = useMemo<ManualTargetOption[]>(() => {
    const list: ManualTargetOption[] = [
      ...customModules.map((m) => ({
        id: m.slug,
        label: m.name,
        subtitlePlaceholder:
          m.provider === "osm_places"
            ? "Ciudad, barrio o especialidad..."
            : m.provider === "comics"
            ? "Guionista, dibujante o editorial..."
            : "Creador, estudio, host o lugar...",
        color: m.colorHex,
        supportsLocation: m.provider === "osm_places" || m.visualType === "map",
      })),
      { id: "track", label: "Canción (Música)", subtitlePlaceholder: "Artista / Banda...", color: "#eab308" },
      { id: "book", label: "Libro", subtitlePlaceholder: "Autor...", color: "#f97316" },
      { id: "game", label: "Videojuego", subtitlePlaceholder: "Estudio desarrollador...", color: "#22c55e" },
    ];
    return list;
  }, [customModules]);

  const defaultManualTarget = useMemo(() => {
    if (filter.startsWith("custom:")) return filter.slice("custom:".length);
    if (filter === "track" || filter === "book" || filter === "game") return filter;
    return customModules[0]?.slug || "track";
  }, [filter, customModules]);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {}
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

  // Si el usuario empieza a teclear estando en /search sin foco en el input (y sin modal abierto), enfocar automáticamente
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (manualOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (active) {
        const tag = active.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable) return;
        if ((tag === "BUTTON" || tag === "A") && (e.key === " " || e.key === "Enter")) return;
      }
      if (e.key.length === 1 && e.key !== " ") {
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [manualOpen]);

  const executeSearch = useCallback(
    async (searchTerm: string, activeFilter: SearchFilter) => {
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

        if (activeFilter.startsWith("custom:")) {
          const slug = activeFilter.slice("custom:".length);
          const mod = customModuleBySlug.get(slug);
          if (mod) {
            const rawCustom = await searchCustomProvider(mod.provider, trimmed, mod.id);
            formattedData = rawCustom.map((item) => ({
              id: item.externalId,
              href: `/media/${mod.slug}/rate/${encodeURIComponent(item.externalId)}`,
              title: item.title,
              subtitle: item.subtitle,
              poster: item.posterUrl,
              typeLabel: mod.name,
              isSquare: mod.provider === "podcasts" || mod.provider === "osm_places",
              accent: mod.colorHex,
              icon: mod.icon,
            }));
          }
        } else if (activeFilter === "track") {
          const rawMusic = await searchMusic(trimmed);
          formattedData = rawMusic
            .map((item: any) => ({
              id: item.id,
              href: `/rate/track/${item.id}`,
              title: item.name,
              subtitle: item.artists?.map((a: any) => a.name).join(", "),
              poster: item.album?.images?.[0]?.url,
              typeLabel: "Canción",
              isSquare: true,
            }))
            .filter((x: any) => x.poster);
        } else if (activeFilter === "album") {
          const rawAlbums = await searchAlbums(trimmed);
          formattedData = rawAlbums
            .map((item: any) => ({
              id: item.id,
              href: `/rate/album/${item.id}`,
              title: item.name,
              subtitle: item.artists?.map((a: any) => a.name).join(", "),
              poster: item.album?.images?.[0]?.url,
              typeLabel: "Álbum",
              isSquare: true,
            }))
            .filter((x: any) => x.poster);
        } else if (activeFilter === "book") {
          const rawBooks = await searchBooks(trimmed);
          formattedData = rawBooks
            .map((item: any) => ({
              id: item.id,
              href: `/rate/book/${item.id}`,
              title: item.title,
              subtitle: item.author,
              poster: item.poster,
              typeLabel: "Libro",
              isSquare: false,
            }))
            .filter((x: any) => x.poster);
        } else if (activeFilter === "game") {
          const rawGames = await searchGames(trimmed);
          formattedData = rawGames
            .map((item: any) => ({
              id: item.id,
              href: `/rate/game/${item.id}`,
              title: item.title,
              poster: item.poster,
              typeLabel: "Videojuego",
              isSquare: false,
            }))
            .filter((x: any) => x.poster);
        } else {
          const rawTMDB = await searchMedia(trimmed, activeFilter as "multi" | "movie" | "tv");
          formattedData = rawTMDB
            .map((item: any) => {
              const t = item.media_type || (item.first_air_date ? "tv" : "movie");
              return {
                id: item.id,
                href: `/rate/${t}/${item.id}`,
                title: item.title || item.name,
                poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
                typeLabel: t === "movie" ? "Película" : "Serie",
                isSquare: false,
              };
            })
            .filter((x: any) => x.poster);
        }

        if (seq === searchSeqRef.current) {
          setResults(formattedData);
        }
      } catch (error) {
        console.error("SearchUI error:", error);
        if (seq === searchSeqRef.current) {
          setSearchError(
            "No se pudieron obtener resultados para esta búsqueda. Comprueba tu conexión a internet o prueba crear la ficha manualmente."
          );
        }
      } finally {
        if (seq === searchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [customModuleBySlug]
  );

  // Restaurar resultados automáticamente al volver con el botón "Volver" si la URL trae ?q=...
  useEffect(() => {
    if (initialQuery.trim().length === 0) return;
    const timer = setTimeout(() => {
      executeSearch(initialQuery, initialFilter);
    }, 0);
    return () => clearTimeout(timer);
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
      <div className="flex flex-col gap-5 mb-10">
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
              className="text-xs uppercase font-bold text-red-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Barra de Búsqueda Fluida */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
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
            className="bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500 text-white px-9 py-5 rounded-3xl font-black text-lg hover:brightness-110 hover:scale-105 active:scale-95 transition-all shadow-[0_0_24px_rgba(99,102,241,0.35)] flex items-center justify-center min-w-[135px] cursor-pointer"
          >
            {loading ? <Loader2 className="animate-spin" size={28} /> : "Buscar"}
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="px-5 py-4 rounded-3xl bg-slate-900/80 hover:bg-cyan-950/60 border border-cyan-400/35 text-cyan-200 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
            title="Si no aparece en ninguna API, crea la ficha manualmente"
          >
            <Plus size={18} />
            <span className="hidden lg:inline">Crear Manual</span>
          </button>
        </form>

        {/* Filtros Interactivos Tipo Píldora (Clásicos + Nuevos & Custom) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">Medios:</span>
          {CLASSIC_FILTER_OPTIONS.map((cat) => {
            const Icon = cat.icon;
            const isActive = filter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleFilterClick(cat.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-full border border-white/10 transition-all text-sm font-bold cursor-pointer ${isActive ? cat.active + " " + cat.color : "bg-slate-900/65 text-slate-300 " + cat.bg}`}
              >
                <Icon size={15} className={isActive ? cat.color : ""} />
                {cat.label}
              </button>
            );
          })}

          {customModules.map((mod) => {
            const filterId = `custom:${mod.slug}`;
            const isActive = filter === filterId;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => handleFilterClick(filterId)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-full border transition-all text-sm font-bold cursor-pointer"
                style={
                  isActive
                    ? {
                        backgroundColor: `${mod.colorHex}2e`,
                        borderColor: mod.colorHex,
                        color: "#ffffff",
                        boxShadow: `0 0 16px ${mod.colorHex}50`,
                      }
                    : {
                        backgroundColor: "rgba(15,23,42,0.65)",
                        borderColor: `${mod.colorHex}30`,
                        color: "#cbd5e1",
                      }
                }
              >
                <ModuleIcon name={mod.icon} size={15} style={{ color: mod.colorHex }} />
                {mod.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resultados de Búsqueda */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {results.map((item) => (
          <Link key={`${item.href}`} href={item.href} className="group relative block cursor-pointer">
            <div className={`relative ${item.isSquare ? "aspect-square" : "aspect-[2/3]"} rounded-2xl overflow-hidden glass border border-white/10 mb-3`}>
              {item.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.poster}
                  alt={item.title}
                  className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-110 group-hover:opacity-40"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center"
                  style={{ background: `linear-gradient(145deg, ${(item.accent || "#06b6d4")}26, #090d1a)` }}
                >
                  <ModuleIcon name={item.icon || "Sparkles"} size={28} style={{ color: item.accent || "#06b6d4" }} />
                  <span className="text-xs font-bold text-slate-300 line-clamp-2">{item.title}</span>
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/40">
                <span className="bg-white text-black font-bold py-2 px-4 rounded-full shadow-lg transform scale-90 group-hover:scale-105 transition-transform">
                  Valorar
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-white font-bold text-sm truncate group-hover:text-cyan-300 transition-colors" title={item.title}>
                {item.title}
              </h3>
              {item.subtitle && (
                <p className="text-slate-400 text-xs truncate" title={item.subtitle}>
                  {item.subtitle}
                </p>
              )}
              <p className="text-slate-500 text-xs uppercase tracking-wider font-semibold">
                {item.typeLabel}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {results.length === 0 && !loading && (
        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-700/60 rounded-2xl p-12 gap-4 bg-slate-950/40">
          <Search size={44} className="text-slate-500" />
          <p className="text-slate-300 text-center">
            {hasSearched
              ? `No se encontraron resultados para "${query.trim()}" en esta categoría.`
              : "Busca tus medios favoritos para empezar a rankearlos."}
          </p>
          {hasSearched && (
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold text-sm cursor-pointer shadow-lg hover:brightness-110"
            >
              <Plus size={16} />
              ¿No aparece? Crear ficha manual
            </button>
          )}
        </div>
      )}

      <ManualEntryModal
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
        defaultTarget={defaultManualTarget}
        targets={manualTargets}
      />
    </div>
  );
}
