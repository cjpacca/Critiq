"use client";
import { useState } from "react";
import { Loader2, Award, Trophy, Crown } from "lucide-react";
import { Radar, RadarChart, LineChart, Line, CartesianGrid, XAxis, YAxis, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { useRouter } from "next/navigation";
import { saveRating } from "@/app/actions/ratings";

const MOVIE_CATEGORIES = [
  { id: "inmersion", label: "Inmersión", max: 150 },
  { id: "impacto", label: "Impacto", max: 150 },
  { id: "ritmo", label: "Ritmo", max: 100 },
  { id: "personajes", label: "Personajes", max: 150 },
  { id: "rewatch", label: "Re-Watch", max: 100 },
  { id: "satisfaccion", label: "Satisfacción", max: 100 },
  { id: "audiovisual", label: "Audiovisual", max: 100 },
  { id: "trama", label: "Trama", max: 150 },
];

const TV_CATEGORIES = [
  { id: "enganche", label: "Enganche", max: 150 },
  { id: "personajes", label: "Personajes", max: 150 },
  { id: "impacto", label: "Impacto", max: 100 },
  { id: "diversion", label: "Diversión", max: 150 },
  { id: "consistencia", label: "Consistencia", max: 100 },
  { id: "historia", label: "Historia", max: 100 },
  { id: "final", label: "Final", max: 75 },
  { id: "ritmo", label: "Ritmo", max: 75 },
  { id: "soundtrack", label: "Soundtrack", max: 50 },
  { id: "escenografia", label: "Escenografía", max: 50 },
];

const MUSIC_CATEGORIES = [
  { id: "impactoEmocional", label: "Impacto Emocional", max: 250 },
  { id: "replay", label: "Replay", max: 200 },
  { id: "melodia", label: "Melodía", max: 200 },
  { id: "letra", label: "Letra", max: 150 },
  { id: "vocesInstrumental", label: "Voces/Instrumental", max: 100 },
  { id: "originalidad", label: "Originalidad", max: 100 },
];

const BOOK_CATEGORIES = [
  { id: "adiccion", label: "Adicción", max: 200 },
  { id: "conexionPersonajes", label: "Conexión Personajes", max: 175 },
  { id: "fluidezLectura", label: "Fluidez Lectura", max: 125 },
  { id: "historia", label: "Historia", max: 125 },
  { id: "mundo", label: "Construcción de Mundo", max: 75 },
  { id: "ritmo", label: "Ritmo", max: 100 },
  { id: "impacto", label: "Impacto", max: 100 },
  { id: "final", label: "Final", max: 100 },
];


const GAME_CATEGORIES = [
  { id: "jugabilidad", label: "Jugabilidad", max: 125 },
  { id: "adiccion", label: "Adicción", max: 100 },
  { id: "disenoNiveles", label: "Diseño Niveles", max: 100 },
  { id: "arte", label: "Arte visual", max: 75 },
  { id: "graficos", label: "Gráficos", max: 75 },
  { id: "historia", label: "Historia", max: 75 },
  { id: "inmersion", label: "Inmersión", max: 75 },
  { id: "sonido", label: "Efectos de sonido", max: 75 },
  { id: "musica", label: "Música", max: 100 },
  { id: "impacto", label: "Impacto", max: 75 },
  { id: "gustoPersonal", label: "Gusto personal", max: 150 },
  { id: "dificultad", label: "Dificultad", max: 75 },
  { id: "rejugabilidad", label: "Rejugabilidad", max: 50 },
  { id: "rendimiento", label: "Rendimiento", max: 75 },
  { id: "personajes", label: "Personajes", max: 50 },
  { id: "detalle", label: "Detalle y pulido", max: 75 },
  { id: "mecanicas", label: "Mecánicas", max: 75 },
  { id: "ia", label: "IA", max: 75 },
];

export function RatingForm({ type, mediaId, mediaData, initialData }: { type: 'movie'|'tv'|'track'|'book'|'game', mediaId: string, mediaData: any, initialData?: any }) {
  const router = useRouter();
  
  const categories = type === 'movie' ? MOVIE_CATEGORIES : type === 'tv' ? TV_CATEGORIES : type === 'track' ? MUSIC_CATEGORIES : type === 'game' ? GAME_CATEGORIES : BOOK_CATEGORIES;
  const accentColor = type === 'movie' ? 'accent-purple-500' : type === 'tv' ? 'accent-blue-500' : type === 'track' ? 'accent-yellow-500' : type === 'game' ? 'accent-green-500' : 'accent-orange-500';
  const buttonColor = type === 'movie' ? 'from-purple-600 to-pink-600' : type === 'tv' ? 'from-blue-600 to-cyan-600' : type === 'track' ? 'from-yellow-600 to-orange-600' : type === 'game' ? 'from-green-600 to-emerald-600' : 'from-orange-600 to-amber-600';
  
  const [scores, setScores] = useState<Record<string, number>>(() => {
    if (initialData) {
      return categories.reduce((acc, cat) => ({ ...acc, [cat.id]: initialData[cat.id] ?? Math.floor(cat.max / 2) }), {});
    }
    return categories.reduce((acc, cat) => ({ ...acc, [cat.id]: Math.floor(cat.max / 2) }), {});
  });
  const [review, setReview] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [extendedStats, setExtendedStats] = useState<any>({
    status: "Completado",
    startDate: "",
    endDate: "",
    replayCount: 0,
    bingeDays: "",
    viewingMedium: "",
    dropPoint: "",
    companions: "",
    playtimeHours: "",
    completionTier: "",
    platform: "",
    difficulty: "",
    achievementsPct: "",
    playCount: "",
    bpm: "",
    valence: "",
    discoveryMonth: "",
    totalPages: "",
    pagesPerDay: "",
    bookFormat: "",
    language: ""
  });
  const [showExtended, setShowExtended] = useState(false);


  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  const handleScoreChange = (id: string, val: number) => {
    setScores(prev => ({ ...prev, [id]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      
      await saveRating(type, mediaData, scores, extendedStats);
      setIsSuccess(true);
      router.refresh();
      setTimeout(() => setIsSaving(false), 500);
      setTimeout(() => setIsSuccess(false), 4000);

    } catch(err) {
      console.error(err);
      setIsSaving(false);
      alert("Hubo un error al guardar.");
    }
  };

  const radarData = categories.map(cat => ({
    subject: cat.label,
    A: ((scores[cat.id] || 0) / cat.max) * 100,
    fullMark: 100
  }));

  const heartbeatData = type === 'book' ? categories.flatMap((cat) => {
    const val = ((scores[cat.id] || 0) / cat.max) * 100;
    // ECG P-QRS-T complex pattern
    return [
      { name: '', value: 10, category: cat.label, actualScore: val },
      { name: '', value: 5, category: cat.label, actualScore: val },
      { name: cat.label, value: Math.max(15, val), isPeak: true, category: cat.label, actualScore: val },
      { name: '', value: -5, category: cat.label, actualScore: val },
      { name: '', value: 12, category: cat.label, actualScore: val },
      { name: '', value: 10, category: cat.label, actualScore: val },
    ];
  }).concat([{ name: '', value: 10, category: '', actualScore: 0 }]) : [];

  const colorHex = type === 'movie' ? '#a855f7' : type === 'tv' ? '#3b82f6' : type === 'track' ? '#eab308' : type === 'game' ? '#22c55e' : '#f97316';


  const getMedalStyles = (tier: string) => {
    if (tier === '100% / Platino') {
      return {
        Icon: Crown,
        color: 'text-cyan-100',
        bg: 'bg-gradient-to-br from-cyan-300 via-blue-500 to-purple-600',
        border: 'border-cyan-200',
        glow: 'shadow-[0_0_40px_rgba(34,211,238,0.7)] animate-pulse',
        label: 'PLATINO PERFECTO'
      };
    }
    if (tier === 'Historia + Extras') {
      return {
        Icon: Trophy,
        color: 'text-yellow-100',
        bg: 'bg-gradient-to-br from-yellow-300 via-amber-500 to-orange-600',
        border: 'border-yellow-200',
        glow: 'shadow-[0_0_25px_rgba(250,204,21,0.6)]',
        label: 'ORO (EXTRAS)'
      };
    }
    if (tier === 'Solo Historia') {
      return {
        Icon: Award,
        color: 'text-slate-100',
        bg: 'bg-gradient-to-br from-slate-300 via-slate-500 to-slate-700',
        border: 'border-slate-300',
        glow: 'shadow-[0_0_15px_rgba(148,163,184,0.4)]',
        label: 'PLATA (HISTORIA)'
      };
    }
    return null;
  };

  const medal = type === 'game' ? getMedalStyles(extendedStats.completionTier) : null;

  return (
    <form onSubmit={handleSave} className="glass-card p-8 flex flex-col gap-8">
      {/* Marcador Total */}
      <div className="flex items-center justify-between border-b border-white/10 pb-8">
        <div>
          <h3 className="text-xl font-bold text-neutral-300">Puntaje Final</h3>
          <p className="text-sm text-neutral-500">Calculado automáticamente</p>
        </div>
        
        {/* Medalla de Completismo (Juegos) */}
        {medal && (
          <div className="hidden sm:flex flex-col items-center justify-center animate-in zoom-in duration-500">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 ${medal.bg} ${medal.border} ${medal.glow} transition-all duration-500 hover:scale-110 cursor-pointer`}>
              <medal.Icon size={32} className={`${medal.color} drop-shadow-md`} />
            </div>
            <span className={`mt-2 text-[10px] font-black uppercase tracking-widest ${medal.color} bg-black/50 px-2 py-0.5 rounded-full border border-white/10`}>
              {medal.label}
            </span>
          </div>
        )}

        <div className="text-right">
          <span className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400">
            {totalScore}
          </span>
          <span className="text-2xl text-neutral-500 font-bold">/{type === 'game' ? 1500 : 1000}</span>
        </div>
      </div>

      {/* Contenedor Principal: Sliders + Radar */}
      <div className="flex flex-col xl:flex-row gap-8 items-center xl:items-stretch">
        
        {/* Sliders de Categorías */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 w-full">
          {categories.map((cat) => (
            <div key={cat.id} className="flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <label className="text-white font-medium">{cat.label}</label>
                <span className="bg-white/10 px-3 py-1 rounded-lg text-sm font-bold font-mono text-white">
                  {scores[cat.id]} <span className="text-neutral-500 text-xs">/ {cat.max}</span>
                </span>
              </div>
              <input 
                type="range" 
                min="0" 
                max={cat.max} 
                value={scores[cat.id]} 
                onChange={(e) => handleScoreChange(cat.id, parseInt(e.target.value))}
                className={`w-full ${accentColor} h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer`}
              />
            </div>
          ))}
        </div>

        {/* Radar Chart (Spider Chart) */}
        <div className="w-full xl:w-[450px] aspect-square xl:aspect-auto bg-black/40 border border-white/5 rounded-3xl flex items-center justify-center p-4 shadow-inner relative overflow-hidden group">
          <div className="absolute top-4 left-5 z-10">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-neutral-500 group-hover:text-white transition-colors">{type === "book" ? "Lectrocardiograma (Heartbeat Chart)" : "Huella Digital (Spider Chart)"}</h4>
          </div>
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-white/5 mix-blend-overlay pointer-events-none" />
          
          <ResponsiveContainer width="100%" height="100%" minHeight={300}>
            {type === 'book' ? (
              <LineChart data={heartbeatData} margin={{ top: 20, right: 20, bottom: 20, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(249, 115, 22, 0.05)" vertical={false} />
                <XAxis dataKey="name" stroke="rgba(255,255,255,0.2)" fontSize={9} tickMargin={10} axisLine={false} tickLine={false} interval={5} />
                <YAxis domain={[-10, 110]} hide={true} />
                <RechartsTooltip 
                  cursor={{ stroke: 'rgba(249, 115, 22, 0.2)', strokeWidth: 2, strokeDasharray: '5 5' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      if (!data.isPeak) return null; // Solo mostramos tooltip en los picos reales
                      return (
                        <div className="bg-black/95 border border-white/10 p-3 rounded-xl shadow-2xl backdrop-blur-md">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1">{data.category}</p>
                          <p className="text-xl font-black" style={{ color: colorHex }}>{Math.round(data.actualScore)}%</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Line 
                  type="linear" 
                  dataKey="value" 
                  stroke={colorHex} 
                  strokeWidth={3} 
                  dot={false}
                  activeDot={{ r: 6, fill: '#000', stroke: colorHex, strokeWidth: 3 }}
                  style={{ filter: `drop-shadow(0 0 8px ${colorHex})` }}
                  animationDuration={2000}
                />
              </LineChart>
            ) : (
              <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.05)" />
                <PolarAngleAxis 
                  dataKey="subject" 
                  tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: 'bold' }} 
                />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: 'rgba(0,0,0,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(10px)' }}
                  itemStyle={{ color: colorHex, fontWeight: 'black', fontSize: '16px' }}
                  formatter={(value: any) => [`${Math.round(value)}%`, 'Fuerza del atributo']}
                  labelStyle={{ display: 'none' }}
                />
                <Radar 
                  name="Fuerza" 
                  dataKey="A" 
                  stroke={colorHex} 
                  strokeWidth={3}
                  fill={colorHex} 
                  fillOpacity={0.25} 
                  activeDot={{ r: 6, fill: '#fff', stroke: colorHex, strokeWidth: 2 }}
                />
              </RadarChart>
            )}
          </ResponsiveContainer>
        </div>

      </div>

      <div className="mt-4">
        <label className="text-white font-medium mb-3 block">Reseña o notas personales (Opcional)</label>
        <textarea 
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Escribe lo que te pareció..."
          className="w-full glass bg-white/5 p-4 rounded-xl text-white placeholder:text-neutral-500 min-h-[120px] focus:outline-none focus:ring-2 focus:ring-white/20"
        />
      </div>

      
      {/* Extended Stats Section */}
      <div className="mt-8 border border-white/10 rounded-xl overflow-hidden bg-white/5 mb-6">
        <button 
          type="button" 
          onClick={() => setShowExtended(!showExtended)}
          className="w-full p-4 flex justify-between items-center text-left hover:bg-white/5 transition-colors"
        >
          <span className="font-bold text-white text-lg">Estadísticas Avanzadas (Opcional)</span>
          <span className="text-xl text-neutral-400">{showExtended ? '−' : '+'}</span>
        </button>
        
        {showExtended && (
          <div className="p-6 pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Campos Globales */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Estado</label>
              <select 
                value={extendedStats.status}
                onChange={e => setExtendedStats({...extendedStats, status: e.target.value})}
                className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500"
              >
                <option value="Pendiente">Pendiente</option>
                <option value="En progreso">En progreso</option>
                <option value="Completado">Completado</option>
                <option value="Abandonado">Abandonado</option>
              </select>
            </div>
            
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Re-plays / Re-lecturas</label>
              <input 
                type="number" min="0"
                value={extendedStats.replayCount}
                onChange={e => setExtendedStats({...extendedStats, replayCount: e.target.value})}
                className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                placeholder="Ej: 2"
              />
            </div>

            {type !== 'movie' && type !== 'game' && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Fecha de Inicio</label>
                  <input type="date" value={extendedStats.startDate} onChange={e => setExtendedStats({...extendedStats, startDate: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" style={{ colorScheme: 'dark' }} />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Fecha de Fin</label>
                  <input type="date" value={extendedStats.endDate} onChange={e => setExtendedStats({...extendedStats, endDate: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" style={{ colorScheme: 'dark' }} />
                </div>
              </>
            )}

            {/* Campos Específicos de Juegos */}
            {type === 'game' && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Días Jugados</label>
                  <input type="number" min="1" value={extendedStats.playDays || ""} onChange={e => setExtendedStats({...extendedStats, playDays: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 14" />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Horas Jugadas</label>
                  <input type="number" step="0.1" value={extendedStats.playtimeHours} onChange={e => setExtendedStats({...extendedStats, playtimeHours: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 45.5" />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Plataforma</label>
                  <input type="text" value={extendedStats.platform} onChange={e => setExtendedStats({...extendedStats, platform: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: PS5, PC, Switch..." />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Completado</label>
                  <select value={extendedStats.completionTier} onChange={e => setExtendedStats({...extendedStats, completionTier: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500">
                    <option value="">Seleccionar...</option>
                    <option value="Solo Historia">Solo Historia</option>
                    <option value="Historia + Extras">Historia + Extras</option>
                    <option value="100% / Platino">100% / Platino</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Logros (%)</label>
                  <input type="number" min="0" max="100" value={extendedStats.achievementsPct} onChange={e => setExtendedStats({...extendedStats, achievementsPct: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 85" />
                </div>
              </>
            )}

            {/* Campos Específicos de Películas / Series */}
            {(type === 'movie' || type === 'tv') && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Medio / Plataforma</label>
                  <input type="text" value={extendedStats.viewingMedium} onChange={e => setExtendedStats({...extendedStats, viewingMedium: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: Cine, Netflix, Stremio..." />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Compañía</label>
                  <input type="text" value={extendedStats.companions} onChange={e => setExtendedStats({...extendedStats, companions: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: Solo, Pareja, Amigos..." />
                </div>
                {type === 'tv' && (
                  <>
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Punto de Abandono</label>
                      <input type="text" value={extendedStats.dropPoint} onChange={e => setExtendedStats({...extendedStats, dropPoint: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: T2 E4" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Días de Maratón (Binge)</label>
                      <input type="number" min="1" value={extendedStats.bingeDays} onChange={e => setExtendedStats({...extendedStats, bingeDays: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 3" />
                    </div>
                  </>
                )}
              </>
            )}

            {/* Campos Específicos de Libros */}
            {type === 'book' && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Páginas Totales</label>
                  <input type="number" min="1" value={extendedStats.totalPages} onChange={e => setExtendedStats({...extendedStats, totalPages: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 350" />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Formato</label>
                  <select value={extendedStats.bookFormat} onChange={e => setExtendedStats({...extendedStats, bookFormat: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500">
                    <option value="">Seleccionar...</option>
                    <option value="Físico">Físico</option>
                    <option value="Kindle/E-Reader">Kindle / E-Reader</option>
                    <option value="PDF/Digital">PDF / Digital</option>
                    <option value="Audiolibro">Audiolibro</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Idioma de Lectura</label>
                  <input type="text" value={extendedStats.language} onChange={e => setExtendedStats({...extendedStats, language: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: Español, Inglés..." />
                </div>
              </>
            )}
            
            {/* Campos Específicos de Música */}
            {type === 'track' && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Reproducciones</label>
                  <input type="number" min="1" value={extendedStats.playCount} onChange={e => setExtendedStats({...extendedStats, playCount: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: 45" />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Vibra (Valence)</label>
                  <input type="text" value={extendedStats.valence} onChange={e => setExtendedStats({...extendedStats, valence: e.target.value})} className="bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-blue-500" placeholder="Ej: Triste, Enérgico, Chill..." />
                </div>
              </>
            )}

          </div>
        )}
      </div>

      
      {isSuccess && (
        <div className="mt-4 p-4 rounded-xl bg-green-500/20 border border-green-500 text-green-400 text-center font-bold">
          ¡Valoración guardada correctamente!
        </div>
      )}
      <button 
        type="submit" 
 
        disabled={isSaving}
        className={`w-full py-5 rounded-2xl bg-gradient-to-r ${buttonColor} text-white font-bold text-lg hover:shadow-lg hover:-translate-y-1 transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {isSaving ? <Loader2 className="animate-spin" /> : "Guardar Valoración"}
      </button>
    </form>
  );
}
