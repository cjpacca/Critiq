# Critiq

**English** | [Español](./README.es.md)

> **Your 100% local, private desktop ecosystem for cultural ratings, deep critical analytics, daily curation, tournaments, and Wrapped.**

**Critiq** is a desktop application for **Windows and Linux** built with Next.js, Electron, and SQLite. No accounts, no cloud servers, and no subscriptions: your entire library lives in a single local `critiq.db` file on your machine and works out of the box with **zero API key setup**.

---

## Download & Installation (Windows & Linux)

Prebuilt desktop installers are available in the **Releases** section:

- **Windows (x64):** download `Critiq.Setup.2.0.0.exe`, run the installer, and follow the setup wizard.
- **Linux (x64):** download `Critiq-2.0.0.AppImage`, grant execution permission, and launch it:
  ```bash
  chmod +x Critiq-2.0.0.AppImage
  ./Critiq-2.0.0.AppImage
  ```

> **Ready out of the box:** your empty local SQLite database is created automatically in your OS user-data directory on first launch, and all media searches work immediately with no configuration required.

---

## Key Features

### Granular Rating & Unlimited Media
- **Deep classic media** with 1000 / 1500-point scales and dedicated signature visualizations:
  - **Movies & TV Series** (*Valley of Death* episode-by-episode season graphs, cast & directors).
  - **Video Games** (18 criteria on a 1500-point scale, completionism medals, and *Game Scatter Plot*).
  - **Music (Tracks)** (6 criteria on a 1000-point scale, BPM tracking, powered by Deezer + iTunes fallback).
  - **Albums** (no categories: the final 1000-point album score is calculated **automatically as the average of rated tracks** once you rate **at least half of the tracklist**, synced seamlessly between **Trackgraph** and your individual Music ratings; includes *Sonic Equalizer*, album heatmap, dedicated `/albums` catalog, and its own tab in `/tops`).
  - **Books** (*Heartbeat Chart* and page tracking).
- **8 built-in extra modules ready to use:** **Anime**, **Manga**, **Comics**, **Podcasts**, **Documentaries**, **Stand-up**, **Gastronomy**, and **Travel & Places**.
- **Custom Media Studio (`/studio`):** create brand-new media modules from scratch (name, icon, color, weighted criteria, scale, API connector or manual mode) and **customize any of the 5 classic media** too (with 1-click reset to defaults).
- **Universal manual entry:** add any work, album, book, place, or experience manually with a cover URL or local image upload.

### Deep Analytics, World Map & Critiq Wrapped
- **Critical DNA (`/analytics`):** bell-curve distribution & critical severity archetype, Pearson category correlation to reveal what truly drives your scores, temporal inflation (weekly/monthly/quarterly/yearly), and **Creator & Genre Constellation + Hall of Fame**.
- **Critiq Wrapped (`/wrapped`):**
  - **Monthly Wrapped** (5 snappy slides) and **Annual Wrapped** (8 detailed slides) with Stories-style progress bar and keyboard navigation.
  - Cross-media **General Champion** of the period + strictly per-media podiums, awards (*Work of the Year, Hidden Gem, Biggest Letdown*), monthly pace, and favorite creators.
  - High-resolution **PNG export** (`1080×1350` monthly / `1080×1560` annual).
- **Interactive World Map (`/map`):** explore your Gastronomy, Travel, and any geolocated ratings across 3 free map styles (**Dark**, **Streets**, and **Satellite** via Esri ArcGIS) with Critiq color-coded pins.

### Daily Curation & Customizable Profile
- **Customizable Profile (`/user/...`):** edit your username and upload a profile picture (auto-optimized locally for offline SQLite storage or via URL, also displayed in the sidebar), view lifetime stats across all media, and showcase your top-rated works (+85%) in a uniform gallery.
- **Daily Consumption & Diary (`/diary` + Home):** track what you are currently watching/reading/playing, write timestamped progress notes with an **anti-spoiler** toggle, and log **Rewatches / Re-reads** (14-day minimum rule) with an opinion-evolution chart.
- **Watchlist & Oracle (`/watchlist`):** organize your *Plan to Watch / Play / Read* backlog with priorities, moods, estimated hours, backlog debt simulator, and a **Multi-Winner Oracle Draw** (pick 1 to N random or priority-weighted winners with per-slot re-roll).
- **Cross-Media Collections (`/collections`):** curate sagas and themed lists combining any classic or custom media with live average score and completion progress.
- **Tier Lists (`/tierlist`) & Topster Shelf (`/topster`):** Drag & Drop builders with high-res **PNG export** (3×3, 4×4, 5×5, Top 10, or custom grids).
- **Annual Goals & Cultural Bingos (`/goals`):** set yearly targets with live automatic progress and play 3×3, 4×4, or 5×5 Cultural Bingo boards linked to real rated covers from your library.

### Arena, Tournaments & Comparator (`/arena`)
- **1 vs 1 Elo Calibration Duels:** precision tie-breakers between closely scored works (≤ 5 points) or free/cross-media mode with keyboard shortcuts (`←` / `→` / `Space`), plus a parallel Elo vs. mathematical ranking table.
- **Simultaneous Media Comparator (2–4 Works):** compare up to 4 works criterion-by-criterion with an overlaid SVG radar chart and per-category crown winners.
- **Symmetric Center-Converging Brackets (Top 8 / 16 / 32 / 64):** left and right wings (e.g., 32 vs. 32) converging inward to the **Grand Final in the exact center**, Focus Mode, tournament history, and golden champion trophies on winning works.

---

## Integrated Data Sources

All data providers work seamlessly out of the box in the desktop app — **no user setup or API keys required**:

| Media / Module | Data Provider |
| :--- | :--- |
| **Movies, TV Series, Documentaries & Stand-up** | TMDB |
| **Music & Albums** | Deezer + iTunes fallback |
| **Video Games** | Steam Store + Wikidata |
| **Books & Comics** | OpenLibrary + Wikipedia |
| **Anime & Manga** | AniList GraphQL |
| **Podcasts** | Apple Podcasts |
| **Gastronomy & Travel** | OpenStreetMap (Nominatim / Photon) + Wikipedia + Esri Maps |

---

## Local Development & Packaging (Private Repository)

> Prerequisites: [Node.js](https://nodejs.org/) **v20+** and `git`.

### Running locally in development
```bash
cp .env.example .env
# Add your TMDB_API_KEY in .env for local development
npm install
npm run db:setup
npm run dev        # Local web server at http://localhost:3000
npm run desktop    # Native Electron window in dev mode
```

Automated startup scripts are also available: `./start.sh` (Linux/macOS) or `start.bat` (Windows).

### Building desktop installers
```bash
# Linux (.AppImage in ./release)
npm run package:linux

# Windows (NSIS .exe installer in ./release)
npm run package:win
```

> The build pipeline (`build:desktop`) automatically generates a 100% empty database template (`prisma/template.db`) and sanitizes the packaged environment so personal ratings and obsolete credentials are never bundled into installers.

---

## Tech Stack

- **Framework:** [Next.js 16 (App Router)](https://nextjs.org/) + React 19 + TypeScript
- **Desktop:** [Electron](https://www.electronjs.org/) + `electron-builder`
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) + `lucide-react`
- **Database:** [Prisma ORM](https://www.prisma.io/) + **Local SQLite**
- **Visualizations:** [Recharts](https://recharts.org/) + custom SVG & Canvas 2D renderers

---

## Privacy & License

- **100% local:** your ratings, diary, profile, collections, tournaments, and goals are stored exclusively on your hard drive (`critiq.db` inside the app's user-data directory).
- **Proprietary Software (All Rights Reserved):** Critiq's source code is private and not open source. Access granted to third parties is limited strictly to personal use of the compiled desktop installers (`.AppImage` and `.exe`). See [LICENSE](./LICENSE) for details.
