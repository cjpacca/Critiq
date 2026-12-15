<p align="center">
  <img src="./assets/icon.png" alt="Critiq Logo" width="110" />
</p>

<h1 align="center">Critiq</h1>

<p align="center">
  <strong>English</strong> | <a href="./README.es.md">Español</a>
</p>

<p align="center">
  <strong>Your 100% local, private desktop ecosystem for cultural ratings, deep critical analytics, daily curation, tournaments, and Wrapped.</strong>
</p>

---

**Critiq** is a desktop application for **Windows and Linux** designed for people who love tracking, rating, curating, and analyzing everything they watch, play, listen to, read, and experience.

- **100% Local & Private:** No accounts, no cloud servers, no subscriptions, and no tracking. Your entire library is stored locally on your own machine (`critiq.db`).
- **Ready Out of the Box:** Zero configuration and **zero API keys required** — install, open, and start rating immediately.

---

## Download & Installation

Get the latest installers from the **[Releases](https://github.com/cjpacca/Critiq/releases/latest)** page:

### Windows (x64)
1. Download **`Critiq.Setup.1.0.0.exe`**.
2. Run the installer and follow the setup wizard (creates Start Menu & Desktop shortcuts automatically).
3. *(Note: Since the installer is not commercially code-signed yet, Windows SmartScreen may show a warning — click **More info → Run anyway**.)*

### Linux (x64)
Choose the package that best matches your distribution:

- **Debian, Ubuntu, Linux Mint, Pop!_OS, Elementary, Zorin (`.deb` — recommended):**
  Integrates automatically into your application menu with icon and launcher:
  ```bash
  sudo apt install ./critiq_1.0.0_amd64.deb
  ```
  *(Or double-click the `.deb` file to install via your software manager.)*

- **Any Linux distribution — Fedora, Arch, Manjaro, openSUSE, Ubuntu, etc. (`.AppImage` — universal):**
  Works across almost all Linux distros without installation:
  ```bash
  chmod +x Critiq-1.0.0.AppImage
  ./Critiq-1.0.0.AppImage
  ```

---

## How to Use Critiq

1. **Search or Create Manually:** Open **Search** from the sidebar, pick any media category, and look up movies, shows, games, tracks, albums, books, anime, manga, comics, podcasts, documentaries, stand-up specials, restaurants, or travel spots. You can also add any custom item manually with a cover URL or local image.
2. **Rate Granularly:**
   - Score each work across tailored criteria on a **0–1000** scale (**0–1500** for Video Games across 18 criteria) and watch your live **Spider Chart** (or **Heartbeat Chart** for Books) update in real time.
   - **Albums** use no categories: their final `/1000` score is calculated **automatically as the average of rated tracks** once you rate **at least half of the album's tracklist** (synced seamlessly between **Trackgraph** and individual **Music** track ratings).
3. **Track Daily & Curate:** Mark works as **Currently Consuming**, log timestamped **Diary** notes (with anti-spoiler masking), record **Rewatches / Re-reads** (14-day rule with opinion-evolution chart), manage your **Watchlist** with the **Multi-Winner Oracle**, build cross-media **Collections**, design **Tier Lists** and **Topster** collages (with HD PNG export), and set **Annual Goals & Cultural Bingos**.
4. **Analyze, Compete & Celebrate:**
   - Explore **Critical DNA** (`/analytics`) to discover your bell curve, severity archetype, category correlations, temporal inflation, and Creator/Genre Constellation.
   - Enter **Arena** (`/arena`) for **1v1 Elo calibration duels** (≤ 5 pt tie-breakers), a **2–4 work Comparator** with overlaid radar, and **Symmetric Brackets** up to Top 64.
   - Generate your **Monthly (5 slides)** and **Annual (8 slides) Critiq Wrapped** with HD PNG summary cards.
   - Customize your **Profile** (username & profile photo) and tailor or create brand-new media types in **Custom Media Studio**.

---

## Key Features at a Glance

- **Classic Media + 8 Built-in Modules + Custom Media Studio:** Movies, TV Series (*Valley of Death* episode charts), Video Games (18 criteria, completionism medals, *Game Scatter Plot*), Music Tracks, Albums (*Trackgraph*, *Sonic Equalizer*, heatmap), Books (*Heartbeat Chart*), Anime, Manga, Comics, Podcasts, Documentaries, Stand-up, Gastronomy, and Travel & Places — all 100% customizable in Media Studio.
- **Interactive World Map:** Pin your Gastronomy, Travel, and custom geolocated experiences across 3 map styles (**Dark**, **Streets**, **Satellite**).
- **Critical DNA Analytics:** Score bell curve, severity archetype, Pearson category correlation, temporal inflation, and Creator/Genre Constellation & Hall of Fame.
- **Daily Curation Suite:** Currently Consuming widget, Anti-Spoiler Diary, Rewatch Evolution, Watchlist & Backlog Debt simulator, Multi-Winner Oracle Draw, Cross-Media Collections, Drag & Drop Tier Lists (+ PNG), Topster Shelf (+ PNG), and Annual Goals & Cultural Bingos (3×3, 4×4, 5×5).
- **Arena & Tournaments:** 1v1 Elo precision duels, 2–4 simultaneous media comparator, and symmetric center-converging brackets (Top 8 / 16 / 32 / 64) with champion trophies on winning works.
- **Critiq Wrapped:** Monthly (5 slides) & Annual (8 slides) Stories-style recap with HD PNG export.

---

## Built With (Technologies)

- **Core Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Desktop Runtime & Packaging:** Electron, `electron-builder` (`.deb`, `.AppImage`, Windows NSIS `.exe`)
- **Database:** Prisma ORM + Local SQLite (`critiq.db`)
- **UI & Visualizations:** Tailwind CSS v4, Lucide Icons, Recharts, custom SVG & Canvas 2D renderers
- **Integrated Media & Map Data Providers:** TMDB, Deezer, iTunes / Apple Podcasts, Steam Store, Wikidata, OpenLibrary, Wikipedia, AniList GraphQL, OpenStreetMap (Nominatim / Photon), and Esri ArcGIS Online Map Tiles

---

## Privacy & License

- **100% Local Data:** Your database (`critiq.db`) is stored solely on your computer inside your OS user-data directory. Critiq does not collect telemetry or upload your ratings anywhere.
- **Proprietary Software (All Rights Reserved):** Critiq is **not open source**. This repository is provided exclusively for official documentation and desktop releases. Third parties may download and use the compiled installers for personal, non-commercial use only. See [LICENSE](./LICENSE) for full terms.
