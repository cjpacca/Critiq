# Critiq

> **Tu ecosistema local y privado de valoraciones culturales, analítica crítica, curaduría diaria, torneos y Wrapped.**

**Critiq** es una aplicación de escritorio para **Windows y Linux** (y ejecutable también en navegador local) construida con Next.js, Electron y SQLite. No requiere cuentas, servidores externos ni suscripciones: toda tu biblioteca vive en un único archivo `critiq.db` en tu equipo.

---

## Características principales

### Valoración granular y medios ilimitados
- **5 medios clásicos profundos** con escalas de 1000 / 1500 puntos y visualizaciones dedicadas:
  - **Películas** y **Series** (gráfica episodio a episodio *Valle de la Muerte*, elenco/directores).
  - **Videojuegos** (15 criterios, medallas de completismo y *Game Scatter Plot*).
  - **Música** (*Sonic Equalizer* y evaluación por álbum o canciones individuales).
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
- **Mapa Mundial Interactivo (`/map`):** visualiza tus experiencias de Gastronomía, Viajes y cualquier módulo geolocalizado con 3 estilos de mapa gratuitos sin API key (**Oscuro**, **Calles** y **Satélite** vía Esri ArcGIS) y pines coloreados según la paleta Critiq.

### Curaduría y uso diario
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

## Fuentes de datos y APIs

Casi toda la aplicación funciona **100% gratis y sin ninguna API key**:

| Medio / Módulo | Proveedor de datos | ¿Requiere API Key? |
| :--- | :--- | :---: |
| **Música** | Deezer API + fallback iTunes | No |
| **Videojuegos** | Steam Store + Wikidata | No |
| **Libros y Cómics** | OpenLibrary + Wikipedia | No |
| **Anime y Manga** | AniList GraphQL API | No |
| **Podcasts** | Apple Podcasts API | No |
| **Gastronomía y Viajes** | OpenStreetMap (Nominatim / Photon) + Wikipedia + Esri Maps | No |
| **Películas, Series, Documentales y Stand-up** | TMDB API | **Sí (gratuita)** |

Para habilitar la búsqueda de Películas, Series, Documentales y Stand-up, crea una clave gratuita en [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) y pégala en tu archivo `.env` como `TMDB_API_KEY`.

---

## Instalación y arranque rápido

### Requisitos previos
- [Node.js](https://nodejs.org/) **v20 o superior**
- `git`

### 1. Clonar el repositorio

```bash
git clone https://github.com/cjpacca/Critiq.git
cd Critiq
```

### 2. Iniciar con script automático (recomendado)

Los scripts de inicio crean `.env` desde `.env.example`, instalan dependencias, inicializan tu base de datos SQLite local (`prisma/critiq.db`) y arrancan Critiq automáticamente:

- **Linux / macOS:**
  ```bash
  chmod +x start.sh
  ./start.sh
  ```
- **Windows:**
  Haz doble clic en `start.bat` (o ejecútalo desde la terminal).

### 3. Arranque manual (modo desarrollo)

```bash
cp .env.example .env
# (Opcional) Edita .env y agrega tu TMDB_API_KEY gratuita
npm install
npm run db:setup
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador, o ejecuta la ventana nativa de escritorio con:

```bash
npm run desktop
```

---

## Empaquetar como aplicación de escritorio

Puedes generar instaladores nativos de escritorio (Electron + Next.js standalone) para Linux y Windows:

```bash
# Linux (.AppImage en ./release)
npm run package:linux

# Windows (instalador .exe NSIS en ./release)
npm run package:win
```

> El proceso de compilación genera automáticamente una plantilla de base de datos 100% vacía (`prisma/template.db`) y sanitiza el `.env` empaquetado para que nunca se incluyan datos personales ni claves obsoletas.

---

## Stack tecnológico

- **Framework:** [Next.js 16 (App Router)](https://nextjs.org/) + React 19 + TypeScript
- **Escritorio:** [Electron](https://www.electronjs.org/) + `electron-builder`
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) + `lucide-react`
- **Base de datos:** [Prisma ORM](https://www.prisma.io/) + **SQLite local**
- **Visualizaciones:** [Recharts](https://recharts.org/) + gráficos SVG / Canvas 2D a medida

---

## Privacidad y licencia

- **100% local:** tus valoraciones, bitácora, colecciones, torneos y metas se almacenan exclusivamente en tu disco duro (`critiq.db` en la carpeta de datos de usuario de la aplicación).
- **Software propietario (Todos los derechos reservados):** el código fuente de Critiq es privado y no es de código abierto. El acceso público está limitado únicamente al uso personal de los instaladores compilados (`.AppImage` y `.exe`). Consulta [LICENSE](./LICENSE) para más detalles.
