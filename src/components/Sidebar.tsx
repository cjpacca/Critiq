"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Tv, Film, Gamepad2, Music, BookOpen, Disc, User, Search, ChevronLeft, ChevronRight, Trophy, Dna } from 'lucide-react';

export function Sidebar({ isCollapsed, setIsCollapsed }: { isCollapsed: boolean, setIsCollapsed: (val: boolean) => void }) {
  const pathname = usePathname();

  const links = [
    { name: 'Inicio', href: '/', icon: Home, accent: '#38bdf8' },
    { name: 'Buscar', href: '/search', icon: Search, accent: '#c084fc' },
    { name: 'Tops (Rankings)', href: '/tops', icon: Trophy, accent: '#fbbf24' },
    { name: 'ADN Crítico', href: '/analytics', icon: Dna, accent: '#22d3ee' },
    { name: 'Series', href: '/series', icon: Tv, accent: '#3b82f6' },
    { name: 'Películas', href: '/movies', icon: Film, accent: '#a855f7' },
    { name: 'Videojuegos', href: '/games', icon: Gamepad2, accent: '#22c55e' },
    { name: 'Música', href: '/music', icon: Music, accent: '#eab308' },
    { name: 'Álbumes', href: '/albums', icon: Disc, accent: '#f59e0b' },
    { name: 'Libros', href: '/books', icon: BookOpen, accent: '#f97316' },
  ];

  return (
    <aside className={`fixed left-0 top-0 h-screen bg-slate-950/85 backdrop-blur-xl flex flex-col gap-6 z-50 py-7 border-r border-slate-800/80 shadow-2xl transition-all duration-300 ${isCollapsed ? 'w-20 px-3' : 'w-64 px-5'}`}>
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
      
      <nav className="flex flex-col gap-1.5 flex-1 mt-2 overflow-y-auto hide-scrollbar">
        {links.map((link) => {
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
              <Icon
                size={19}
                className="shrink-0 transition-transform"
                style={{ color: link.accent, opacity: isActive ? 1 : 0.85 }}
              />
              {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap">{link.name}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-2 border-t border-slate-800/80">
        <Link 
          href="/user/CritiqAdmin"
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-indigo-500/20 to-purple-500/20 hover:from-indigo-500/30 hover:to-purple-500/30 border border-indigo-400/30 text-indigo-100 font-semibold transition-all text-sm ${isCollapsed ? 'px-0' : ''}`}
          title={isCollapsed ? 'Mi Perfil' : undefined}
        >
          <User size={16} className="shrink-0 text-indigo-300" />
          {!isCollapsed && <span className="whitespace-nowrap">Mi Perfil</span>}
        </Link>
      </div>
    </aside>
  );
}
