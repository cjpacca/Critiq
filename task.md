# Critiq v2 — Master Roadmap & Task Tracker

> Documento vivo de trabajo para evolucionar **Critiq** de un tracker de valoraciones a un **ecosistema personal de cultura, memoria, curaduría y análisis crítico**.

---

## ✅ Base Completada (v1)
- [x] 5 Medios base: Series, Películas, Videojuegos, Música, Libros (escalas 1000 / 1500 pts)
- [x] Visualizaciones firma: Spider Chart, Galaxia Multi-Media, Vitrina Dorada, Heatmap Global, Valle de la Muerte (Series), Sonic Equalizer (Música), Game Scatter Plot, Heartbeat Chart (Libros), Cast/Elenco
- [x] Refactorización integral: Prisma Singleton, paleta de colores unificada (`src/lib/colors.ts`), formulario modular, manejo de errores
- [x] Empaquetado Desktop: `.AppImage` (Linux) y `.exe` (Windows) con SQLite local

---

## 1. Analítica Profunda & ADN Crítico
Explotar los datos y metadatos ya almacenados (`raw_metadata`, fechas, categorías, creadores) para revelar patrones ocultos del gusto personal.

- [x] **Curva de Campana y Severidad Crítica**
  - [x] Distribución de puntajes global y por medio (histograma / campana suavizada)
  - [x] Métricas de exigencia: media, mediana, desviación estándar y "arquetipo de severidad"
- [x] **Correlación de Categorías ("Qué decide realmente tu nota")**
  - [x] Cálculo estadístico de correlación (Pearson / impacto relativo) entre cada sub-categoría y el `totalScore` por medio
  - [x] Visualización de pesos reales vs. pesos teóricos (ej. qué categoría predice tus obras maestras +850)
- [x] **Inflación Temporal (Mensual y Anual)**
  - [x] Evolución del promedio de notas a lo largo del tiempo con selector de granularidad (**Semanal** / **Mensual** / **Trimestral** / **Anual**)
  - [x] Comparativa de volumen consumido vs. exigencia por periodo
- [x] **Constelación de Creadores y Géneros**
  - [x] Extractor unificado de directores, actores, estudios, autores, artistas y géneros desde `raw_metadata`
  - [x] Grafo interactivo de nodos conectados por obra + puntaje promedio por nodo
  - [x] **Hall of Fame de Creadores y Géneros** (Top rankings automáticos con mínimo configurable de obras)

---

## 2. Nuevas Medias, Mejora de APIs & Custom Media Studio
Ampliar el catálogo de experiencias culturales con fuentes de datos precisas, actualizadas y con fallback robusto.

- [x] **UX Base (Navegación & Buscador)**
  - [x] Botón global de **Volver** en todas las pestañas (`LayoutWrapper.tsx`) con persistencia de búsqueda en URL (`?q=&filter=`)
  - [x] Auto-focus inmediato al entrar a **Buscar** y al cambiar filtros (escribir sin clickear)
- [x] **Mejora del Motor de Búsqueda & Música (Prioridad de Calidad de Datos)**
  - [x] Reemplazar iTunes como fuente única de Música -> **Deezer API** (catálogo principal, portadas 1000×1000, BPM, sin suscripción) + **iTunes** como complemento/fallback deduplicado + fallback local en BD
  - [x] Preservación 100% de las 694 valoraciones existentes y auto-sincronización inteligente (`iTunes → Deezer`) sin duplicados al abrir/editar una canción ya valorada
  - [x] Arquitectura **Fallback Manual** (botón *Crear Manual* en el buscador y en cada módulo con URL o subida de foto local, compatible incluso con Música, Libros y Videojuegos)
- [x] **Nuevos Medios: Anime & Manga**
  - [x] Integración con **AniList GraphQL API** (actualizada al día, estudios/autores, episodios/volúmenes, géneros, portadas HD)
  - [x] Módulos propios en el Sidebar (`/media/anime`, `/media/manga`) y píldoras en el Buscador, 100% editables desde Media Studio
- [x] **Nuevos Medios Audiovisuales: Podcasts, Documentales y Stand-up**
  - [x] **Documentales & Stand-up:** módulos propios (`/media/documentales`, `/media/standup`) conectados a TMDB filtrado por género
  - [x] **Podcasts:** módulo propio (`/media/podcasts`) conectado a Apple Podcasts API con portadas HD y conteo de episodios
- [x] **Gastronomía, Viajes y Lugares** *(Fase 2.2)*
  - [x] Módulos propios en Sidebar (`/media/gastronomia` y `/media/viajes`) con categorías de experiencia (100% editables desde Media Studio)
  - [x] Integración de geocodificación y lugares (**Nominatim OpenStreetMap + Photon fallback + fotos Wikipedia**) + subida de foto propia y ubicación en ficha manual
  - [x] **Mapa Interactivo de Experiencias** (`/map` + vista por módulo + mini-mapa en ficha, 3 estilos gratis sin API key vía Esri ArcGIS: Oscuro, Calles y Satélite, zoom/pan/encuadre y pines coloreados según la paleta Critiq)
- [x] **Personalización Universal de Todas las Medias**
  - [x] Edición de nombre, ícono, color, visibilidad en Sidebar y categorías/pesos también para las 5 medias clásicas (Series, Películas, Videojuegos, Música y Libros) con restauración original en 1 clic
- [x] **Cómics & Novelas Gráficas** *(Fase 2.3)*
  - [x] Módulo **Cómics** (`/media/comics`) con búsqueda combinada sin API key (**OpenLibrary** con portadas HD y detalles de obra + **Wikipedia ES/EN** para arcos, novelas gráficas y cómic europeo/latino)
  - *(Nota: módulo de Deportes descartado por enfoque de la plataforma)*
- [x] **Custom Media Studio (`/studio`)**
  - [x] Creador y editor dinámico de módulos propios desde la UI: nombre, ícono (20 opciones), color, escala automática, categorías con pesos, visibilidad en Sidebar y conector de búsqueda (API o manual)

---

## 3. Consumo Diario, Backlog, Colecciones, Tier Lists & Estantería
Convertir Critiq en una herramienta de uso diario (antes, durante y después de consumir una obra).

- [x] **Modo Consumo Diario ("En Curso"), Bitácora y Rewatch** *(Fase 3.1)*
  - [x] Widget/Sección **"Actualmente Consumiendo"** en el Home (`/`) y barra rápida en cada obra con actualización rápida de progreso (`-` / `+`, capítulo, página, horas, etiqueta libre y estado)
  - [x] **Bitácora / Diario en Vivo:** notas fechadas vinculadas a progreso específico (ej. *"Temp 2 Ep 4"*, *"Pág. 180"*, *"15h jugadas"*), moods y opción **anti-spoilers** (en cada ficha + vista global `/diary` en Sidebar + reflejado en Heatmap)
  - [x] **Historial de Rewatch / Re-lectura / Re-jugado:** registrar múltiples pasadas con snapshot de puntaje validando la regla mínima de **≥ 2 semanas (14 días)** entre revisiones y **gráfica SVG de evolución de opinión** en el tiempo
- [x] **Watchlist / Backlog Inteligente ("Por Ver / Leer / Jugar / Escuchar")** *(Fase 3.2)*
  - [x] Gestión completa del estado `Planeado` (`/watchlist` + botón en todas las fichas) con prioridades (`Imprescindible / Alta / Media / Baja`), etiquetas de *mood*, duración estimada, notas y quién te lo recomendó + paso en 1 clic a **En Curso**
  - [x] **Oráculo / Sorteo de Decisión Multi-Ganador:** filtra por medio(s), duración disponible, mood y prioridad, elige **1 o más ganadores** (1–5 o personalizado, azar puro o ponderado por prioridad), animación de ruleta y re-sorteo individual por puesto
  - [x] Métricas de **Deuda de Backlog** (horas totales, barra multicolor por medio, ritmo real de los últimos 90 días y simulador interactivo de horas/semana)
- [x] **Colecciones Temáticas y Sagas (Cross-Media)** *(Fase 3.3)*
  - [x] Crear y editar colecciones (`/collections` + botón `+ Colección` en todas las fichas) que mezclen cualquier medio (clásicos y personalizados)
  - [x] Vista curatorial con puntaje medio normalizado en vivo, progreso de completado, orden manual/cronológico/puntaje y accesos directos a Tier List y Topster
- [x] **Generador de Tier Lists (Drag & Drop)** *(Fase 3.3)*
  - [x] Constructor interactivo (`/tierlist`) de filas configurables (S / A / B / C / D o personalizadas: renombrar, recolorear, reordenar, añadir/borrar) alimentado desde tus obras valoradas, medios o colecciones
  - [x] Auto-sugerencia inicial basada en tus puntajes Critiq + reordenamiento libre Drag & Drop
  - [x] Exportación limpia a imagen PNG en alta resolución vía Canvas 2D + `/api/image-proxy`
- [x] **Estantería / Collage / Póster (Estilo Topster)** *(Fase 3.3)*
  - [x] Generador de cuadrículas visuales (`/topster`: 3×3, 4×4, 5×5, Top 10 o personalizado) con portadas 1:1 o 2:3, índice lateral estilo Topster, títulos opcionales, badges de puntaje y 5 temas oscuros
  - [x] Exportación a PNG en alta resolución lista para compartir

---

## 4. Modo Torneo, Duelos & Comparador (`/arena`)

- [x] **Modo 1 vs 1 (Desempate de Precisión ≤ 5 pts y Calibración Elo)**
  - [x] Enfrentamientos automáticos entre obras con diferencias muy pequeñas (**≤ 5 puntos**) + modo libre/cross-media y atajos de teclado (`←` / `→` / `Espacio`)
  - [x] Registro persistente de historial de duelos (`DuelHistory`) y **Ranking Elo paralelo vs. Ranking por puntaje matemático** (`WorkEloRating`)
- [x] **Comparador Simultáneo (2 a 4 Obras Categoría a Categoría)**
  - [x] Selección simultánea de **2 hasta 4 obras** (mismo medio o cross-media normalizado)
  - [x] **Radar Superpuesto SVG** + **tabla detallada categoría a categoría** resaltando la ganadora en cada criterio y el líder global
- [x] **Generador de Brackets Simétricos hacia el Centro (Top 8 / 16 / 32 / 64)**
  - [x] Arquitectura simétrica de afuera hacia adentro (**32 izquierda vs 32 derecha** en Top 64, 16 vs 16 en Top 32, 8 vs 8 en Top 16, 4 vs 4 en Top 8) convergiendo hacia la **Gran Final exactamente en el centro**
  - [x] Soporte por medio individual, colección específica, año o cross-media con seeding por nota o aleatorio + **Modo Enfoque** (votar partido a partido) y controles de zoom/centrado
  - [x] Historial de torneos pasados (`TournamentRecord`) y **trofeo/medalla dorada al campeón** visible en la ficha de la obra

---

## 5. Critiq Wrapped (Resumen Mensual y Anual — `/wrapped`)
- [x] **Experiencia Cinematográfica por Slides (Mensual compacto / Anual detallado)**
  - [x] **Wrapped Mensual (5 slides ágiles):** Pulso del mes, **Campeón General del Mes** (único premio cross-media), Ganadores Individuales por Medio, Arquetipo del Mes y Tarjeta PNG HD (`1080×1350`)
  - [x] **Wrapped Anual (8 slides detallados):** Volumen total (obras, horas jugadas, páginas, días de binge, notas de bitácora), **Campeón General del Año** (único premio cross-media), Podios Top 3 Individuales por Medio, Ritmo Mensual (Mes Más Intenso / Generoso / Exigente con filtro por medio), Premios Individuales por Medio (*Obra del Año, Joya Oculta, Mayor Decepción*), Creadores/Artistas Favoritos por Medio, Arquetipo Crítico + comparativa vs. periodo anterior y Póster Anual PNG HD (`1080×1560`)

---

## 6. Metas, Pulido Final y Preparación para GitHub (v2.0.0)
- [x] **Metas, Retos Anuales y Bingos Culturales** (`/goals`)
  - [x] Metas anuales con progreso automático en vivo desde tus valoraciones (obras, horas, páginas u obras maestras +850), indicador de ritmo y plantillas en 1 clic
  - [x] Tableros de Bingo Cultural (3×3, 4×4, 5×5) con plantillas temáticas, casillas editables, vinculación de portadas reales y detector automático de líneas de BINGO
- [x] **Refactorización integral y pulido de calidad**
  - [x] **Valoración completa de Álbumes (Regla del 50%):** basta con valorar al menos la mitad de las canciones de un álbum (`ceil(N/2)`, sincronizado entre Trackgraph y canciones de Música) para desbloquear la valoración granular del álbum sobre 1000 pts, con catálogo propio en `/albums` y pestaña en `/tops`
  - [x] Helpers compartidos centralizados (`src/lib/serverHelpers.ts` con `getLocalUser`/`getLocalUserId`), eliminación de restos multi-usuario sin uso (`social.ts`, `FriendButton`, `compare/`), perfil local robusto sin 404, limpieza de assets, 0 errores en TypeScript y ESLint, skeletons de carga global y accesos rápidos en Home
- [x] **Preparación de repositorio para GitHub (Escritorio Windows y Linux)**
  - [x] Seguridad Git auditada (`.env`, `*.db`, backups y `release/` protegidos en `.gitignore`), `.env.example` actualizado sin credenciales obsoletas, `LICENSE` propietaria (All Rights Reserved), `package.json` v2.0.0 (`private: true`), empaquetado con `template.db` vacía y `.env` sanitizado, scripts de arranque (`start.sh` / `start.bat`) y `README.md` completo
  - *(Nota: la idea de PWA móvil / sincronización en la nube fue descartada por decisión de diseño para mantener Critiq 100% enfocado en escritorio Windows/Linux y privacidad local.)*
