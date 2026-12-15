<p align="center">
  <img src="./assets/icon.png" alt="Logo de Critiq" width="110" />
</p>

<h1 align="center">Critiq</h1>

<p align="center">
  <a href="./README.md">English</a> | <strong>Español</strong>
</p>

<p align="center">
  <strong>Tu ecosistema local y privado de escritorio para valoraciones culturales, analítica crítica, curaduría diaria, torneos y Wrapped.</strong>
</p>

---

**Critiq** es una aplicación de escritorio para **Windows y Linux** pensada para quienes disfrutan registrar, puntuar, curar y analizar todo lo que ven, juegan, escuchan, leen y experimentan.

- **100% Local y Privada:** sin cuentas, sin servidores externos, sin suscripciones y sin rastreo. Toda tu biblioteca vive en tu propio equipo (`critiq.db`).
- **Lista desde el primer clic:** cero configuración y **sin necesidad de API keys** — instala, abre y empieza a valorar al instante.

---

## Descarga e Instalación

Descarga los instaladores oficiales desde la página de **[Releases](https://github.com/cjpacca/Critiq/releases/latest)**:

### Windows (x64)
1. Descarga **`Critiq.Setup.1.0.0.exe`**.
2. Ejecuta el instalador y sigue el asistente (crea accesos directos en el Menú Inicio y Escritorio automáticamente).
3. *(Nota: al no contar aún con firma comercial de código, Windows SmartScreen puede mostrar un aviso — haz clic en **Más información → Ejecutar de todas formas**.)*

### Linux (x64)
Elige el paquete adecuado para tu distribución:

- **Debian, Ubuntu, Linux Mint, Pop!_OS, Elementary, Zorin (`.deb` — recomendado):**
  Se integra automáticamente en tu menú de aplicaciones con su ícono y lanzador:
  ```bash
  sudo apt install ./critiq_1.0.0_amd64.deb
  ```
  *(O haz doble clic en el archivo `.deb` para instalarlo desde tu gestor de software.)*

- **Cualquier distribución Linux — Fedora, Arch, Manjaro, openSUSE, Ubuntu, etc. (`.AppImage` — universal):**
  Funciona en prácticamente cualquier distro Linux sin necesidad de instalación:
  ```bash
  chmod +x Critiq-1.0.0.AppImage
  ./Critiq-1.0.0.AppImage
  ```

---

## Cómo usar Critiq

1. **Busca o crea manualmente:** abre **Buscar** en la barra lateral, elige el medio que quieras y encuentra películas, series, videojuegos, canciones, álbumes, libros, anime, manga, cómics, podcasts, documentales, stand-up, gastronomía o viajes. También puedes crear cualquier obra manualmente con una URL o imagen local.
2. **Valora con precisión:**
   - Puntúa cada obra criterio por criterio en escala **0–1000** (**0–1500** en Videojuegos con 18 criterios) y observa en vivo tu **Spider Chart** (o **Heartbeat Chart** en Libros).
   - **Álbumes:** no usan categorías; su nota final sobre `1000` se calcula **automáticamente como el promedio de sus canciones valoradas** en cuanto puntúas **al menos la mitad de las pistas** (sincronizado entre **Trackgraph** y tus canciones individuales de **Música**).
3. **Uso diario y curaduría:** marca obras **En Curso**, escribe notas fechadas en tu **Bitácora** (con opción anti-spoilers), registra **Rewatches / Re-lecturas** (regla mínima de 14 días con gráfica de evolución de opinión), organiza tu **Watchlist** con el **Oráculo multi-ganador**, crea **Colecciones** cross-media, arma **Tier Lists** y collages **Topster** (exportables en PNG HD) y cumple **Metas Anuales y Bingos Culturales**.
4. **Analiza, compite y celebra:**
   - Explora **ADN Crítico** (`/analytics`) para ver tu curva de campana, arquetipo de severidad, correlación de categorías, inflación temporal y tu Constelación / Hall of Fame de Creadores y Géneros.
   - Entra a **Arena** (`/arena`) para **duelos 1 vs 1 Elo** (desempates ≤ 5 pts), **Comparador de 2 a 4 obras** con radar superpuesto y **Brackets simétricos** hasta Top 64.
   - Genera tu **Critiq Wrapped Mensual (5 slides)** y **Anual (8 slides)** con pósteres PNG en alta resolución.
   - Personaliza tu **Perfil** (nombre de usuario y foto) y edita o crea nuevos tipos de medios en **Custom Media Studio**.

---

## Resumen de Características

- **Medios Clásicos + 8 Módulos Integrados + Custom Media Studio:** Películas, Series (*Valle de la Muerte* por episodios), Videojuegos (18 criterios, medallas de completismo, *Game Scatter Plot*), Música, Álbumes (*Trackgraph*, *Sonic Equalizer*, mapa de calor), Libros (*Heartbeat Chart*), Anime, Manga, Cómics, Podcasts, Documentales, Stand-up, Gastronomía y Viajes & Lugares — todos 100% personalizables en Media Studio.
- **Mapa Mundial Interactivo:** visualiza tus pines de Gastronomía, Viajes y experiencias geolocalizadas en 3 estilos de mapa (**Oscuro**, **Calles** y **Satélite**).
- **Analítica ADN Crítico:** curva de campana, arquetipo crítico, correlación de Pearson por categoría, inflación temporal y Constelación + Hall of Fame de Creadores y Géneros.
- **Suite de Curaduría Diaria:** widget *Actualmente Consumiendo*, Bitácora anti-spoilers, Evolución de Rewatch, Watchlist + simulador de Deuda de Backlog, Oráculo multi-ganador, Colecciones cross-media, Tier Lists Drag & Drop (+ PNG), Estantería Topster (+ PNG) y Metas Anuales + Bingos Culturales (3×3, 4×4, 5×5).
- **Arena y Torneos:** duelos 1 vs 1 Elo de precisión, comparador simultáneo de 2 a 4 obras y brackets simétricos convergiendo al centro (Top 8 / 16 / 32 / 64) con trofeos dorados en las fichas campeonas.
- **Critiq Wrapped:** resúmenes mensuales (5 slides) y anuales (8 slides) estilo Stories con exportación en PNG HD.

---

## Tecnologías Utilizadas

- **Framework Principal:** Next.js 16 (App Router), React 19, TypeScript
- **Escritorio y Empaquetado:** Electron, `electron-builder` (`.deb`, `.AppImage`, instalador NSIS `.exe` para Windows)
- **Base de Datos:** Prisma ORM + SQLite local (`critiq.db`)
- **Interfaz y Visualizaciones:** Tailwind CSS v4, Lucide Icons, Recharts, renderizadores SVG y Canvas 2D a medida
- **Proveedores Integrados de Medios y Mapas:** TMDB, Deezer, iTunes / Apple Podcasts, Steam Store, Wikidata, OpenLibrary, Wikipedia, AniList GraphQL, OpenStreetMap (Nominatim / Photon) y Esri ArcGIS Online Map Tiles

---

## Privacidad y Licencia

- **Datos 100% Locales:** tu base de datos (`critiq.db`) se guarda únicamente en tu disco duro dentro de la carpeta de datos de usuario de tu sistema operativo. Critiq no recopila telemetría ni sube tus valoraciones a ningún servidor.
- **Software Propietario (Todos los derechos reservados):** Critiq **no es de código abierto**. Este repositorio se publica exclusivamente para documentación oficial y descargas de escritorio. El uso por terceros está limitado al uso personal y no comercial de los instaladores compilados. Consulta [LICENSE](./LICENSE) para más detalles.
