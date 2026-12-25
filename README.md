# TriNetra — Seismic GIS Hero & Command Centre

**TriNetra** combines an interactive, scroll-driven 3D Earth & GIS storytelling hero for recent **India earthquake scenarios** with the **TriNetra Command Centre** geospatial operations workspace (`#command-centre`) — gated by a Password-Protected 12-Keyword PDF Officer Login & Sign-Up portal with dark/light Liquid Glass UI and live telemetry feeds.

---

## Key Capabilities

### 1. Scroll-Driven 3D Globe Story (`/`)
Built with React, React Three Fiber (`three`), GSAP ScrollTrigger, and Lenis:
- **Multi-Scenario India Earthquake Context** (`src/data/scenario.ts`):
  - **Assam Earthquake (`assam`, default)**: M 5.5 crustal earthquake (`us7000qw56`, 14 Sep 2025, 29 km depth, Udalguri–Guwahati belt).
  - **Dharamsala Earthquake (`dharamsala`, `?scenario=dharamsala`)**: M 5.0 Himalayan thrust earthquake (`us7000u8c3`, 24 Dec 2026, 10 km depth, Dhauladhar belt).
- **Pre/Post Seismic GIS Terrain & Structural Exposure Twin** (`src/scene/`): Before/after GIS terrain comparison, structural footprints, seismic hazard zones, and emergency hospital routing along OpenStreetMap corridors.
- **No WebGL / Reduced-Motion Fallbacks**: `/?nogl` and `/?still` routes render accessible static and reduced-motion experiences.

### 2. Command Officer Login & First-Time Sign Up (`/#command-centre`)
Built with a **Warm Basalt (Dark) & Alabaster (Light) Liquid Glass** interface (`src/command-centre/components/LoginScreen.tsx`, `src/command-centre/utils/officerKeyPdf.ts`):
- **First-Time Sign Up**: Enter an officer name and PDF password to issue **12 WebCrypto-randomized keywords** and download an encrypted PDF Key Card (`jsPDF`, `userPassword`). Only per-word **SHA-256** hashes are stored locally.
- **Officer Login**: Enter the registered officer name and match **5 randomly selected keyword positions** from the password-protected PDF to unlock the Command Centre.

### 3. TriNetra Command Centre (`#command-centre`)
- **10 Operational Modules** (`src/command-centre/navigation/routes.ts`):
  1. `Overview` (`overview`) — Live India/AP situation map (`StatewideMap`), KPI cards, alerts, geography inspector, incidents, and USGS seismic events.
  2. `Geographical Intelligence` (`geographical-intelligence`) — District, Mandal, and Village navigation, boundary overlays, spatial radius queries, and operational alert zone management.
  3. `Evidence Inspection` (`evidence-reports`) — Evidence ledger, live USGS seismic records, provenance metadata, and verification history.
  4. `Analytics & Reports` (`analytics`) — Breakdown charts, time trends, CSV export, and printable situation reports.
  5. `Dam Break & Inundation` (`dam-break`) — Reservoir breach modeling, GloFAS river discharge, and downstream settlement evacuation analysis.
  6. `Flash Flood Intelligence` (`flash-flood`) — Catchment evaluation combining Open-Meteo rainfall/soil moisture and AWS Terrarium DEM slope.
  7. `Heatwave & Thermal Stress` (`heatwave`) — 28-district baseline combined with live Open-Meteo temperature, humidity, and derived Heat Index.
  8. `Rainfall & Inundation EWS` (`rainfall-ews`) — Live RainViewer radar playback and forecast threshold monitoring.
  9. `Urban Flood Nowcasting` (`urban-flood`) — Road drainage bottleneck evaluation and verified OSM hospital overlays.
  10. `Landslide Risk Monitor` (`landslide`) — Slope susceptibility telemetry across hill ghats and seismic corridors.
- **Live 24h Earthquake Alerts** (`src/command-centre/components/NotificationPanel.tsx`): Seeds past-24-hour USGS seismic detections, polls every 60 seconds, supports `India 24h` / `All 24h` filtering, and pushes native desktop browser alerts when enabled.

---

## Live Data & Deterministic GIS Sources

- **Live Earthquake Feed** (`src/command-centre/services/usgsEarthquakes.ts`): Queries the [USGS FDSN Event API](https://earthquake.usgs.gov/fdsnws/event/1/query) (`format=geojson`, India bounding box `6°–36°N, 68°–98°E`, M4.0+) to populate live disaster events, KPI counts, map markers, and analytics when operating without an authenticated Supabase session.
- **Weather, Radar & Elevation Telemetry** (`src/command-centre/services/intelligence/`): Live feeds from **Open-Meteo** (`OpenMeteoService.ts`), **RainViewer** (`RainViewerService.ts`), and **AWS Terrarium DEM** (`TerrariumElevationService.ts`).
- **GIS Vector & Raster Packs** (`scripts/geodata/india-earthquake.mjs`, `public/assets/landing/`, `public/geodata/`): Built deterministically from **AWS Terrain Tiles**, **OpenStreetMap** footprints/roads/hospitals, **Natural Earth** borders, and **USGS Earthquake Hazards** metadata (`us7000qw56`, `us7000u8c3`).
- **Optional Live Backend**: Configure Supabase public keys in `.env.local` to enable live database synchronization, realtime incident subscriptions, and officer workflow mutations via `@trinetra/api-client`.

> **Note:** Routes, exposure counts, and GIS scenarios are for analysis and situational visualization and are not certified for operational emergency dispatch.

---

## Quick Start

**Requirements:** Node.js `20.19+` or `22.12+` (serve via Vite; opening `index.html` over `file://` is not supported).

```bash
npm install
npm run dev
```

Open [http://localhost:5173/](http://localhost:5173/) (or the port printed by Vite).

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with workspace aliases and HMR |
| `npm run build` | Run TypeScript type-checking (`tsc --noEmit`) and build static bundle into `dist/` |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm run preview` | Preview the built production bundle locally |

---

## Useful Routes & Parameters

- `/#command-centre` — Opens the Officer Login / Sign-Up gate and unlocks the Command Centre (`Overview`).
- `/#command-centre/<route>` — Deep link to any module (e.g., `/#command-centre/geographical-intelligence`, `/#command-centre/analytics`).
- `/?scenario=assam` or `/?scenario=dharamsala` — Switch active India earthquake scenario in the Globe Story.
- `/?nogl` — Non-WebGL fallback view.
- `/?still` — Reduced-motion view.

---

## Environment Configuration

Copy `.env.example` to `.env` or `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_RESQ_APP_URL` | *(empty)* | Optional external app origin; leave blank to use the built-in Command Centre |
| `VITE_RESQ_ROUTE_COMMAND` | `/command-centre` | Command Centre route path when `VITE_RESQ_APP_URL` is set |
| `VITE_RESQ_ROUTE_MAP` | `/geographical-intelligence` | Geospatial map route path when `VITE_RESQ_APP_URL` is set |
| `VITE_RESQ_ROUTE_FUSION` | `/analytics` | Analytics route path when `VITE_RESQ_APP_URL` is set |

---

## Repository Structure

```text
src/
├── App.tsx                     # Root switcher between Globe Story and Command Centre
├── state.ts                    # Shared UI/theme store (localStorage: trinetra-theme)
├── styles.css                  # Tailwind v4 tokens, dark/light theme palettes & shell rules
├── data/
│   ├── scenario.ts             # Assam & Dharamsala earthquake metadata & APP route targets
│   └── load.ts                 # Binary DEM, road, building & layer asset loaders
├── story/
│   ├── journey.ts              # Scroll clock, chapters, camera & cue keyframes
│   └── scroll.ts               # Lenis + GSAP ScrollTrigger orchestration & hash mode switching
├── scene/                      # R3F 3D Globe, Terrain, Buildings, MapLayers & camera stage
├── ui/                         # Opening, Chrome, Story, Problem, Inspector & Fallback UI
└── command-centre/             # Integrated Command Centre (10 modules, Officer Key PDF auth, MapLibre/Leaflet, live USGS)
packages/                       # Shared workspace libraries (@trinetra/api-client, shared-ui, etc.)
public/
├── assets/landing/             # Assam & Dharamsala GIS elevation, imagery & vector layers
└── geodata/                    # Regional district, road, and OSM hospital GeoJSON layers
scripts/geodata/                # Deterministic India earthquake GIS asset generator
```

---

## Themes & Styling

- Bundled font: **Albert Sans** (`@fontsource-variable/albert-sans`).
- Dark and light themes are defined in `src/styles.css` and synchronized with the 3D scene (`uLight` uniform) and `localStorage` (`trinetra-theme`).
- Required attribution and data source credits appear in [src/ui/Problem.tsx](src/ui/Problem.tsx) and [public/assets/landing/manifest.json](public/assets/landing/manifest.json).
