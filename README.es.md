# Critiq

[English](./README.md) | **Español**

> **Tu ecosistema local y privado de valoraciones culturales, analítica crítica, curaduría diaria, torneos y Wrapped.**

**Critiq** es una aplicación de escritorio para **Windows y Linux** construida con Next.js, Electron y SQLite. No requiere cuentas, servidores externos ni suscripciones: toda tu biblioteca vive en un único archivo `critiq.db` en tu propio equipo y funciona desde el primer inicio **sin configurar ninguna API key**.

---

## Descarga e instalación (Windows y Linux)

Los instaladores compilados se publican en la sección **Releases**:

- **Windows (x64):** descarga `Critiq.Setup.2.0.0.exe`, ejecútalo y sigue el asistente de instalación.
- **Linux (x64):** descarga `Critiq-2.0.0.AppImage`, dale permisos de ejecución y ábrelo:
  ```bash
  chmod +x Critiq-2.0.0.AppImage
  ./Critiq-2.0.0.AppImage
  ```

> **Listo desde el primer arranque:** tu base de datos SQLite local vacía se crea automáticamente en la carpeta de datos de usuario de tu sistema operativo y todas las búsquedas de medios funcionan al instante sin configuración adicional.

---

## Características principales

### Valoración granular y medios ilimitados
- **Medios clásicos profundos** con escalas de 1000 / 1500 puntos y visualizaciones dedicadas:
  - **Películas y Series** (gráfica episodio a episodio *Valle de la Muerte*, elenco y directores).
  - **Videojuegos** (18 criterios sobre 1500 pts, medallas de completismo y *Game Scatter Plot*).
  - **Música (Canciones)** (6 criterios sobre 1000 pts, BPM y catálogo vía Deezer + fallback iTunes).
  - **Álbumes** (sin categorías: la nota final sobre 1000 pts se calcula **automáticamente como el promedio de las canciones valoradas** en cuanto puntúas **al menos la mitad de las pistas**, sincronizado entre **Trackgraph** y tus canciones individuales de Música; incluye *Sonic Equalizer*, mapa de calor, catálogo propio en `/albums` y pestaña dedicada en `/tops`).
  - **Libros** (*Heartbeat Chart* y seguimiento de páginas).
- **8 módulos adicionales listos para usar:** **Anime**, **Manga**, **Cómics**, **Podcasts**, **Documentales**, **Stand-up**, **Gastronomía** y **Viajes & Lugares**.
- **Custom Media Studio (`/studio`):** crea nuevos medios desde cero (nombre, ícono, color, categorías con pesos, escala y conector de búsqueda o entrada manual) y **personaliza también cualquiera de los 5 medios clásicos** (con restauración original en 1 clic).
- **Creación manual universal:** agrega cualquier obra, disco, libro, lugar o experiencia manualmente con portada por URL o imagen local.

### Analítica profunda, Mapa Mundial y Critiq Wrapped
- **ADN Crítico (`/analytics`):** curva de campana y arquetipo de severidad crítica, correlación de Pearson para descubrir qué categorías deciden realmente tu nota, inflación temporal (semanal/mensual/trimestral/anual) y **Constelación + Hall of Fame de Creadores y Géneros**.
- **Critiq Wrapped (`/wrapped`):**
  - **Wrapped Mensual** (5 slides ágiles) y **Wrapped Anual** (8 slides detallados) con barra estilo Stories y navegación por teclado.
  - **Campeón General** cross-media del periodo + podios, premios (*Obra del Año, Joya Oculta, Decepción*), ritmo mensual y creadores favoritos **estrictamente individuales por medio**.
  - Exportación en **PNG de alta resolución** (`1080×1350` mensual / `1080×1560` anual).
- **Mapa Mundial Interactivo (`/map`):** visualiza tus experiencias de Gastronomía, Viajes y cualquier módulo geolocalizado con 3 estilos de mapa gratuitos (**Oscuro**, **Calles** y **Satélite** vía Esri ArcGIS) y pines coloreados según la paleta Critiq.

### Curaduría, Perfil y uso diario
- **Perfil personalizable (`/user/...`):** cambia tu nombre de usuario y añade tu foto de perfil (subida local optimizada offline o por URL, reflejada también en la barra lateral), consulta tus estadísticas vitales de todos los medios y tu vitrina uniforme de obras sobresalientes (+85%).
- **Consumo Diario y Bitácora (`/diary` + Home):** sigue lo que estás viendo/leyendo/jugando en curso, escribe notas fechadas por progreso con opción **anti-spoilers**, y registra **Rewatches / Re-lecturas** (regla de ≥ 14 días) con gráfica de evolución de tu opinión.
- **Watchlist y Oráculo (`/watchlist`):** gestiona tu lista *Por Ver / Jugar / Leer* con prioridades, moods, duración estimada, deuda de backlog y un **Oráculo multi-ganador** (sortea 1 a N ganadores aleatorios o ponderados por prioridad con re-sorteo por puesto).
- **Colecciones Cross-Media (`/collections`):** agrupa obras de distintos medios por saga o temática con puntaje medio normalizado y progreso en vivo.
- **Tier Lists (`/tierlist`) y Estantería Topster (`/topster`):** ordena con Drag & Drop y exporta collages (3×3, 4×4, 5×5, Top 10 o personalizados) y Tier Lists en **PNG de alta resolución**.
- **Metas Anuales y Bingos Culturales (`/goals`):** define metas anuales con progreso automático en vivo y juega tableros de Bingo Cultural (3×3, 4×4, 5×5) vinculando portadas reales de tu biblioteca.

### Arena, Torneos y Comparador (`/arena`)
- **Duelos 1 vs 1 (Calibración Elo):** desempata obras con diferencias muy pequeñas (≤ 5 puntos) o en modo libre con atajos de teclado (`←` / `→` / `Espacio`) y compara tu ranking Elo contra el matemático.
- **Comparador Simultáneo (2 a 4 obras):** enfrenta hasta 4 obras categoría a categoría con radar SVG superpuesto y ganador por criterio.
- **Brackets Simétricos (Top 8 / 16 / 32 / 64):** torneo con mitades izquierda y derecha (ej. 32 vs 32) convergiendo hacia la **Gran Final en el centro**, Modo Enfoque, historial de torneos y trofeo dorado en la ficha de la obra campeona.

---

## Fuentes de datos integradas

Todos los proveedores funcionan directamente en la aplicación de escritorio **sin que el usuario tenga que configurar claves ni APIs**:

| Medio / Módulo | Proveedor de datos |
| :--- | :--- |
| **Películas, Series, Documentales y Stand-up** | TMDB |
| **Música y Álbumes** | Deezer + fallback iTunes |
| **Videojuegos** | Steam Store + Wikidata |
| **Libros y Cómics** | OpenLibrary + Wikipedia |
| **Anime y Manga** | AniList GraphQL |
| **Podcasts** | Apple Podcasts |
| **Gastronomía y Viajes** | OpenStreetMap (Nominatim / Photon) + Wikipedia + Esri Maps |

---

## Desarrollo local y empaquetado (Repositorio privado)

> Requisitos previos: [Node.js](https://nodejs.org/) **v20 o superior** y `git`.

### Arranque rápido en desarrollo
```bash
cp .env.example .env
# Agrega tu TMDB_API_KEY en .env para entorno local de desarrollo
npm install
npm run db:setup
npm run dev        # Servidor web local en http://localhost:3000
npm run desktop    # Ventana nativa Electron en modo desarrollo
```

También puedes usar los scripts automáticos `./start.sh` (Linux/macOS) o `start.bat` (Windows).

### Empaquetar instaladores de escritorio
```bash
# Linux (.AppImage en ./release)
npm run package:linux

# Windows (instalador .exe NSIS en ./release)
npm run package:win
```

> El pipeline de compilación (`build:desktop`) genera automáticamente una base de datos plantilla 100% vacía (`prisma/template.db`) y sanitiza el entorno empaquetado para que nunca se incluyan datos personales ni credenciales obsoletas en los instaladores.

---

## Stack tecnológico

- **Framework:** [Next.js 16 (App Router)](https://nextjs.org/) + React 19 + TypeScript
- **Escritorio:** [Electron](https://www.electronjs.org/) + `electron-builder`
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) + `lucide-react`
- **Base de datos:** [Prisma ORM](https://www.prisma.io/) + **SQLite local**
- **Visualizaciones:** [Recharts](https://recharts.org/) + gráficos SVG / Canvas 2D a medida

---

## Privacidad y licencia

- **100% local:** tus valoraciones, bitácora, perfil, colecciones, torneos y metas se almacenan exclusivamente en tu disco duro (`critiq.db` en la carpeta de datos de usuario de la aplicación).
- **Software propietario (Todos los derechos reservados):** el código fuente de Critiq es privado y no es de código abierto. El acceso de terceros está limitado únicamente al uso personal de los instaladores compilados (`.AppImage` y `.exe`). Consulta [LICENSE](./LICENSE) para más detalles.
