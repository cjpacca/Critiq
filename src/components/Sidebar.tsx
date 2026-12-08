"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Disc, User, Search, ChevronLeft, ChevronRight, Trophy, Dna, Wand2, Globe, BookOpenText, Bookmark, FolderKanban, Layers, LayoutGrid, Swords, Sparkles, Target } from 'lucide-react';
import type { CustomModuleDTO } from '@/lib/customModules';
import { CLASSIC_MEDIA_DEFAULTS, CLASSIC_MEDIA_ORDER, type ClassicMediaConfigDTO } from '@/lib/classicMediaDefaults';
import { ModuleIcon } from '@/components/ModuleIcon';
import type { SidebarUserProfile } from '@/app/actions/users';

export function Sidebar({
  isCollapsed,
  setIsCollapsed,
  customModules = [],
  classicConfigs = [],
  userProfile,
}: {
  isCollapsed: boolean;
  setIsCollapsed: (val: boolean) => void;
  customModules?: CustomModuleDTO[];
  classicConfigs?: ClassicMediaConfigDTO[];
  userProfile?: SidebarUserProfile;
}) {
  const pathname = usePathname();

  const mainLinks = [
    { name: 'Inicio', href: '/', icon: Home, accent: '#38bdf8' },
    { name: 'Buscar', href: '/search', icon: Search, accent: '#c084fc' },
    { name: 'Tops (Rankings)', href: '/tops', icon: Trophy, accent: '#fbbf24' },
    { name: 'ADN Crítico', href: '/analytics', icon: Dna, accent: '#22d3ee' },
    { name: 'Critiq Wrapped', href: '/wrapped', icon: Sparkles, accent: '#ec4899' },
    { name: 'Mapa Mundial', href: '/map', icon: Globe, accent: '#0ea5e9' },
  ];

  const curatorialLinks = [
    { name: 'Diario & Bitácora', href: '/diary', icon: BookOpenText, accent: '#a855f7' },
    { name: 'Watchlist & Oráculo', href: '/watchlist', icon: Bookmark, accent: '#f59e0b' },
    { name: 'Arena & Torneos', href: '/arena', icon: Swords, accent: '#f43f5e' },
    { name: 'Metas & Bingos', href: '/goals', icon: Target, accent: '#22c55e' },
    { name: 'Colecciones', href: '/collections', icon: FolderKanban, accent: '#c084fc' },
    { name: 'Tier Lists', href: '/tierlist', icon: Layers, accent: '#fb7185' },
    { name: 'Estantería Topster', href: '/topster', icon: LayoutGrid, accent: '#06b6d4' },
  ];

  const resolvedClassics: ClassicMediaConfigDTO[] =
    classicConfigs.length > 0
      ? classicConfigs
      : CLASSIC_MEDIA_ORDER.map((k) => ({ ...CLASSIC_MEDIA_DEFAULTS[k], isCustomized: false }));

  const visibleClassics = resolvedClassics.filter((c) => c.showInSidebar);

  const visibleCustomModules = customModules.filter((m) => m.showInSidebar);
  const studioActive = pathname.startsWith('/studio');

  return (
    <aside className={`fixed left-0 top-0 h-screen bg-slate-950/85 backdrop-blur-xl flex flex-col gap-5 z-50 py-6 border-r border-slate-800/80 shadow-2xl transition-all duration-300 ${isCollapsed ? 'w-20 px-3' : 'w-64 px-5'}`}>
      <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between px-2'}`}>
        <Link href="/" className="flex items-center gap-3 overflow-hidden group">
          <img src="/icon.jpeg" alt="Critiq Logo" className="min-w-[32px] w-8 h-8 rounded-xl shadow-[0_0_16px_rgba(168,85,247,0.35)] ring-1 ring-purple-400/40 object-cover" />
          {!isCollapsed && (
            <h1 className="text-2xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-100 to-purple-300">
              Critiq
            </h1>
          )}
        </Link>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-cyan-300 transition-colors flex-shrink-0 cursor-pointer"
        >
          {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>
      
      <nav className="flex flex-col gap-1 flex-1 overflow-y-auto hide-scrollbar pr-0.5">
        {mainLinks.map((link) => {
          const Icon = link.icon;
          const isActive = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
          return (
            <Link 
              key={link.name} 
              href={link.href}
              className={`flex items-center gap-3 py-2.5 rounded-xl border transition-all duration-200 ${
                isCollapsed ? 'justify-center px-0' : 'px-3.5'
              } ${
                isActive
                  ? 'text-white font-bold shadow-md'
                  : 'text-slate-400 hover:text-white border-transparent hover:bg-white/[0.06]'
              }`}
              style={
                isActive
                  ? {
                      backgroundColor: `${link.accent}20`,
                      borderColor: `${link.accent}55`,
                      boxShadow: `0 0 18px ${link.accent}22`,
                    }
                  : undefined
              }
              title={isCollapsed ? link.name : undefined}
            >
              <Icon size={18} className="shrink-0" style={{ color: link.accent, opacity: isActive ? 1 : 0.85 }} />
              {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap">{link.name}</span>}
            </Link>
          );
        })}

        <div className="my-2 border-t border-slate-800/80" />
        {!isCollapsed && (
          <span className="px-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
            Curaduría
          </span>
        )}

        {curatorialLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname.startsWith(link.href);
          return (
            <Link
              key={link.name}
              href={link.href}
              className={`flex items-center gap-3 py-2 rounded-xl border transition-all duration-200 ${
                isCollapsed ? 'justify-center px-0' : 'px-3.5'
              } ${
                isActive
                  ? 'text-white font-bold shadow-md'
                  : 'text-slate-400 hover:text-white border-transparent hover:bg-white/[0.06]'
              }`}
              style={
                isActive
                  ? {
                      backgroundColor: `${link.accent}20`,
                      borderColor: `${link.accent}55`,
                      boxShadow: `0 0 18px ${link.accent}22`,
                    }
                  : undefined
              }
              title={isCollapsed ? link.name : undefined}
            >
              <Icon size={17} className="shrink-0" style={{ color: link.accent, opacity: isActive ? 1 : 0.85 }} />
              {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap truncate">{link.name}</span>}
            </Link>
          );
        })}

        <div className="my-2 border-t border-slate-800/80" />
        {!isCollapsed && (
          <span className="px-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
            Medios
          </span>
        )}

        {visibleClassics.map((cfg) => {
          const href = `/${cfg.routeSlug}`;
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link 
              key={cfg.mediaKey} 
              href={href}
              className={`flex items-center gap-3 py-2 rounded-xl border transition-all duration-200 ${
                isCollapsed ? 'justify-center px-0' : 'px-3.5'
              } ${
                isActive
                  ? 'text-white font-bold shadow-md'
                  : 'text-slate-400 hover:text-white border-transparent hover:bg-white/[0.06]'
              }`}
              style={
                isActive
                  ? {
                      backgroundColor: `${cfg.colorHex}20`,
                      borderColor: `${cfg.colorHex}55`,
                      boxShadow: `0 0 18px ${cfg.colorHex}22`,
                    }
                  : undefined
              }
              title={isCollapsed ? cfg.name : undefined}
            >
              <ModuleIcon name={cfg.icon} size={18} className="shrink-0" style={{ color: cfg.colorHex, opacity: isActive ? 1 : 0.85 }} />
              {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap truncate">{cfg.name}</span>}
            </Link>
          );
        })}

        <Link
          href="/albums"
          className={`flex items-center gap-3 py-2 rounded-xl border transition-all duration-200 ${
            isCollapsed ? 'justify-center px-0' : 'px-3.5'
          } ${
            pathname.startsWith('/albums')
              ? 'text-white font-bold shadow-md'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/[0.06]'
          }`}
          style={
            pathname.startsWith('/albums')
              ? {
                  backgroundColor: '#f59e0b20',
                  borderColor: '#f59e0b55',
                  boxShadow: '0 0 18px #f59e0b22',
                }
              : undefined
          }
          title={isCollapsed ? 'Álbumes' : undefined}
        >
          <Disc size={18} className="shrink-0" style={{ color: '#f59e0b', opacity: pathname.startsWith('/albums') ? 1 : 0.85 }} />
          {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap">Álbumes</span>}
        </Link>

        {visibleCustomModules.length > 0 && (
          <>
            <div className="my-2 border-t border-slate-800/80" />
            {!isCollapsed && (
              <span className="px-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
                Más Medios
              </span>
            )}
            {visibleCustomModules.map((mod) => {
              const href = `/media/${mod.slug}`;
              const isActive = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={mod.id}
                  href={href}
                  className={`flex items-center gap-3 py-2 rounded-xl border transition-all duration-200 ${
                    isCollapsed ? 'justify-center px-0' : 'px-3.5'
                  } ${
                    isActive
                      ? 'text-white font-bold shadow-md'
                      : 'text-slate-400 hover:text-white border-transparent hover:bg-white/[0.06]'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: `${mod.colorHex}24`,
                          borderColor: `${mod.colorHex}60`,
                          boxShadow: `0 0 18px ${mod.colorHex}26`,
                        }
                      : undefined
                  }
                  title={isCollapsed ? mod.name : undefined}
                >
                  <ModuleIcon
                    name={mod.icon}
                    size={18}
                    className="shrink-0"
                    style={{ color: mod.colorHex, opacity: isActive ? 1 : 0.9 }}
                  />
                  {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap truncate">{mod.name}</span>}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className="mt-auto pt-3 border-t border-slate-800/80 space-y-2">
        <Link
          href="/studio"
          className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border font-bold transition-all text-xs ${
            isCollapsed ? 'px-0' : 'px-3'
          } ${
            studioActive
              ? 'bg-fuchsia-500/25 border-fuchsia-400/60 text-fuchsia-100 shadow-[0_0_16px_rgba(217,70,239,0.3)]'
              : 'bg-fuchsia-500/10 hover:bg-fuchsia-500/20 border-fuchsia-500/30 text-fuchsia-200'
          }`}
          title={isCollapsed ? 'Media Studio' : undefined}
        >
          <Wand2 size={15} className="shrink-0 text-fuchsia-300" />
          {!isCollapsed && <span className="whitespace-nowrap">Media Studio</span>}
        </Link>

        <Link 
          href={`/user/${encodeURIComponent(userProfile?.username || 'CritiqAdmin')}`}
          className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-gradient-to-r from-indigo-500/20 to-purple-500/20 hover:from-indigo-500/30 hover:to-purple-500/30 border border-indigo-400/30 text-indigo-100 font-semibold transition-all text-xs ${isCollapsed ? 'px-0' : 'px-3'}`}
          title={isCollapsed ? (userProfile?.name || 'Mi Perfil') : undefined}
        >
          {userProfile?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={userProfile.avatarUrl}
              alt={userProfile.name}
              className="w-5 h-5 rounded-full object-cover border border-indigo-300/50 shrink-0"
            />
          ) : (
            <User size={15} className="shrink-0 text-indigo-300" />
          )}
          {!isCollapsed && (
            <span className="whitespace-nowrap truncate">
              {userProfile?.name && userProfile.name !== 'Usuario Local' ? userProfile.name : 'Mi Perfil'}
            </span>
          )}
        </Link>
      </div>
    </aside>
  );
}
