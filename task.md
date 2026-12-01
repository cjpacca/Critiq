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
- [ ] **Mejora del Motor de Búsqueda & Música (Prioridad de Calidad de Datos)**
  - [x] Reemplazar iTunes como fuente única de Música -> **Deezer API** (catálogo principal, portadas 1000×1000, BPM, sin suscripción) + **iTunes** como complemento/fallback deduplicado + fallback local en BD
  - [x] Preservación 100% de las 694 valoraciones existentes y auto-sincronización inteligente (`iTunes → Deezer`) sin duplicados al abrir/editar una canción ya valorada
  - [ ] Arquitectura **Fallback Manual** (permitir crear/editar cualquier obra manualmente con portada si ninguna API la encuentra)
- [ ] **Sub-media: Anime & Manga**
  - [ ] Integración con **AniList GraphQL API** (actualizada al día, arcos, estudios, relación Anime ↔ Manga) + Jikan (MAL) fallback
  - [ ] Sub-media integrada dentro de Series (Anime) y Libros (Manga) con categorías/filtros dedicados y visualización de **Arc Chart**
- [ ] **Nuevas Sub-medias / Módulos Audiovisuales: Podcasts, Documentales y Stand-up**
  - [ ] **Documentales & Stand-up:** filtros y categorías dedicadas vía TMDB (género Documentary / keyword Stand-up)
  - [ ] **Podcasts:** integración vía **Spotify Web API** (`shows`) + **Podcast Index API**, con seguimiento por episodio/programa
- [ ] **Gastronomía, Viajes y Lugares**
  - [ ] Categorías propias de experiencia (ej. Gastronomía: sabor, ambiente, servicio, relación calidad-precio; Viajes: cultura, paisajes, gastronomía, memorabilidad)
  - [ ] Integración de geocodificación y lugares (**OpenStreetMap / Photon** + soporte de foto local y coordenadas)
  - [ ] **Mapa Interactivo de Experiencias** con pines coloreados según la paleta Critiq
- [ ] **Deportes (Fútbol, Partidos, Copas, Torneos y Otros Deportes) & Cómics** *(en análisis de APIs)*
  - [ ] Definir arquitectura de APIs para Deportes (Fútbol, NBA, F1, Tenis, etc. + eventos históricos vía Wikidata + registro manual rápido)
  - [ ] Integración de **Cómics** (ComicVine / Metron API + volúmenes/arcos)
- [ ] **Custom Media Studio** *(pendiente de conversación de diseño)*
  - [ ] Creador dinámico de módulos propios desde la UI: nombre, ícono, color, escala, categorías con pesos y conector de búsqueda opcional (API o manual)

---

## 3. Consumo Diario, Backlog, Colecciones, Tier Lists & Estantería
Convertir Critiq en una herramienta de uso diario (antes, durante y después de consumir una obra).

- [ ] **Modo Consumo Diario ("En Curso"), Bitácora y Rewatch**
  - [ ] Widget/Sección **"Actualmente Consumiendo"** en el Home con actualización rápida de progreso (capítulo, página, horas, estado)
  - [ ] **Bitácora / Diario en Vivo:** notas fechadas vinculadas a progreso específico (ej. *"Temp 2 Ep 4"*, *"Pág. 180"*, *"15h jugadas"*) con opción anti-spoilers
  - [ ] **Historial de Rewatch / Re-lectura / Re-jugado:** registrar múltiples pasadas con snapshot de puntaje cuando exista diferencia temporal (regla mínima de **≥ 2 semanas** entre revisiones) y gráfica de evolución de tu opinión en el tiempo
- [ ] **Watchlist / Backlog Inteligente ("Por Ver / Leer / Jugar / Escuchar")**
  - [ ] Gestión completa del estado `Planeado` con prioridades, etiquetas de *mood* (ej. corto, denso, relax, obra maestra) y notas de quién te lo recomendó
  - [ ] **Oráculo / Ruleta de Decisión:** filtrar por medio, duración disponible y mood para elegir qué consumir hoy
  - [ ] Métricas de **Deuda de Backlog** (tiempo estimado pendiente según tu ritmo actual)
- [ ] **Colecciones Temáticas y Sagas (Cross-Media)**
  - [ ] Crear colecciones que mezclen cualquier medio (ej. *"Saga Dune: Libros + Películas + OST"*, *"Estética Cyberpunk"*)
  - [ ] Vista curatorial con puntaje medio de la colección, progreso de completado y orden manual o cronológico
- [ ] **Generador de Tier Lists (Drag & Drop)**
  - [ ] Constructor interactivo de filas configurables (S / A / B / C / D o personalizadas) alimentado desde tus obras ya valoradas, colecciones o filtros
  - [ ] Auto-sugerencia inicial basada en tus puntajes Critiq + reordenamiento libre manual
  - [ ] Exportación limpia a imagen PNG en alta resolución
- [ ] **Estantería / Collage / Póster (Estilo Topster)**
  - [ ] Generador de cuadrículas visuales (3×3, 4×4, 5×5, estantería personalizada) con portadas, títulos opcionales, badges de puntaje y tema oscuro/personalizable
  - [ ] Exportación a PNG lista para compartir

---

## 4. Modo Torneo & Duelos (Calibrador de Rankings)
*(Diseño detallado pendiente de conversación antes de implementar)*

- [ ] **Modo 1 vs 1 (Desempate y Calibración Elo)**
  - [ ] Enfrentamientos automáticos entre obras con puntuaciones muy cercanas (ej. diferencia ≤ 25 pts) o modo libre/cross-media
  - [ ] Registro de historial de duelos y ranking Elo paralelo vs. ranking por puntaje matemático
- [ ] **Generador de Brackets (Torneos de hasta Top 64)**
  - [ ] Generación de llaves dinámicas según cantidad de obras disponibles (Top 8, 16, 32 o 64) con seeding inteligente (por nota o aleatorio)
  - [ ] Soporte por medio individual, colección específica, año o cross-media
  - [ ] Historial de torneos pasados y trofeo/medalla al campeón en la ficha de la obra

---

## 5. Critiq Wrapped (Resumen Mensual y Anual)
- [ ] **Experiencia Cinematográfica por Slides (Mensual / Anual)**
  - [ ] Resumen de actividad total: obras terminadas, horas jugadas, páginas leídas, capítulos vistos, álbumes escuchados
  - [ ] Premios automáticos del periodo: *Obra del Año* por medio, *Joya Oculta*, *Mayor Decepción*, *Mes más intenso*, *Creador favorito* y *Arquetipo Crítico del Periodo*
  - [ ] Comparativa con el periodo anterior (ej. 2025 vs. 2026)
  - [ ] Exportación de tarjetas resumen en PNG de alta resolución

---

## 6. Por Definir y Profundizar (Conversación Abierta)
Espacio para aterrizar ideas adicionales antes de diseñar su implementación:
- [ ] **Bóveda de Recuerdos / Citas / Escenas memorables** (¿incluir frases de libros, escenas de cine, capturas?)
- [ ] **Dimensión Social / Comparador offline** (importar/exportar perfil `.critiq` de amigos, Watch Parties con revelación simultánea de notas)
- [ ] **Metas, Retos Anuales y Bingos Culturales**
- [ ] **Utilidades Pro:** Importadores (Letterboxd, Goodreads, Steam, Spotify, MAL), Backups automáticos, exportación Markdown/Obsidian, Command Palette (`Ctrl + K`), o asistente/recomendador inteligente
- [ ] **Detalles específicos que quieras agregar o ajustar de los puntos 1 al 5**
