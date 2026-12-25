<div align="center">

<br />

# TRINETRA
### Seismic GIS Globe Story &nbsp;·&nbsp; Encrypted PDF Officer Auth &nbsp;·&nbsp; Command Centre

[![React 19](https://img.shields.io/badge/React-19.3-141210?style=for-the-badge&logo=react&logoColor=d4c3a3)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.1-141210?style=for-the-badge&logo=typescript&logoColor=d4c3a3)](tsconfig.json)
[![Vite 8](https://img.shields.io/badge/Vite-8.4-141210?style=for-the-badge&logo=vite&logoColor=d4c3a3)](vite.config.ts)
[![Three.js](https://img.shields.io/badge/Three.js-R3F_0.188-141210?style=for-the-badge&logo=threedotjs&logoColor=d4c3a3)](src/scene/Stage.tsx)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-6.23-141210?style=for-the-badge&logo=maplibre&logoColor=d4c3a3)](src/command-centre/components/TrinetraMap.tsx)
[![USGS Live](https://img.shields.io/badge/USGS_FDSN-Live_24h_Feed-2f6b55?style=for-the-badge)](src/command-centre/services/usgsEarthquakes.ts)

<br />

**Interactive navigation:**
[Quick Start](#-quick-start) &nbsp;•&nbsp;
[System Architecture](#-system-architecture) &nbsp;•&nbsp;
[Officer Key Auth](#-12-keyword-pdf-authentication-flow) &nbsp;•&nbsp;
[10 Command Modules](#-command-centre-module-explorer) &nbsp;•&nbsp;
[Earthquake Scenarios](#-india-earthquake-scenarios) &nbsp;•&nbsp;
[Live API Playground](#-live-telemetry-apis--playground)

<br />

</div>

> **TriNetra** pairs a scroll-choreographed **3D Earth & Seismic GIS Story** (`/`) with an integrated **10-Module Command Centre** (`/#command-centre`) — unlocked through a **Password-Protected 12-Keyword PDF Vault** with a Warm Basalt & Alabaster Liquid Glass interface, live 24-hour USGS seismic alerts, and deterministic geospatial layers.

---

## ✦ Quick Start

> [!IMPORTANT]
> Requires **Node.js `20.19+` or `22.12+`**. Serve through Vite (`npm run dev` / `npm run preview`); opening `index.html` directly over `file://` will show a blank page.

```bash
git clone https://github.com/bhaskar241106/H-E-R-O.git
cd H-E-R-O
npm install
npm run dev
```

<details>
<summary><strong>⚡ Expand: Scripts, Local Ports & Environment Setup</strong></summary>

### Available NPM Scripts

| Command | Purpose | Output |
| :--- | :--- | :--- |
| `npm run dev` | Start Vite dev server with HMR & `@trinetra/*` workspace aliases | Local dev URL (e.g. `http://localhost:5173/`) |
| `npm run build` | Type-check (`tsc --noEmit`) + bundle static application | Production bundle in `dist/` |
| `npm run typecheck` | Run strict TypeScript checking across `src/` & `packages/` | Zero-emit verification |
| `npm run preview` | Serve compiled `dist/` bundle locally | Production preview server |

### Optional Environment Configuration

Copy `.env.example` to `.env.local` if connecting external host routes or Supabase PostGIS:

```bash
cp .env.example .env.local
```

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_RESQ_APP_URL` | *(empty)* | External app origin; keep empty to launch the built-in Command Centre |
| `VITE_RESQ_ROUTE_COMMAND` | `/command-centre` | Target path when `VITE_RESQ_APP_URL` is configured |
| `VITE_RESQ_ROUTE_MAP` | `/geographical-intelligence` | Geospatial intelligence target route |
| `VITE_RESQ_ROUTE_FUSION` | `/analytics` | Analytics & reports target route |

</details>

---

## 🧭 System Architecture

Click and zoom the interactive Mermaid flowchart below on GitHub to trace how the **Globe Hero**, **12-Keyword PDF Gate**, **10 Command Centre Modules**, and **Live Telemetry APIs** connect cleanly without hardcoded data.

```mermaid
flowchart TB
    subgraph Entry["1 · Scroll-Driven 3D Globe Hero (/)"]
        Scroll["Lenis + GSAP ScrollTrigger Clock"] --> R3F["React Three Fiber + Three.js Stage"]
        Scenarios["Assam M5.5 & Dharamsala M5.0 Packs"] --> R3F
        R3F -->|"#command-centre · Launch App"| Gate
    end

    subgraph Auth["2 · Encrypted PDF Officer Gate"]
        Gate{"Vault Session Active?"}
        Gate -->|"First-Time Sign Up"| Issue["WebCrypto 12 Keywords + jsPDF Password Lock"]
        Issue --> HashVault["SHA-256 Per-Position Digests (localStorage)"]
        Gate -->|"Officer Login"| Challenge["Name + Random 5-of-12 Keyword Verification"]
        Challenge -->|"Match"| Session["Command Operator Session"]
        HashVault --> Challenge
    end

    subgraph Command["3 · Unified Command Centre (10 Modules)"]
        Session --> Layout["Top Bar + 24h USGS Bell + Sidebar"]
        Layout --> Core["Core Ops: Overview · Geo Intelligence · Evidence · Analytics"]
        Layout --> Hazard["Hazard EWS: Dam Break · Flash Flood · Heatwave · Rainfall · Urban Flood · Landslide"]
    end

    subgraph Feeds["4 · Live Open Telemetry & Local GIS"]
        USGS["USGS FDSN & all_day.geojson (60s Poll)"] --> Core
        USGS --> Layout
        Meteo["Open-Meteo Weather & GloFAS"] --> Hazard
        Radar["RainViewer Radar"] --> Hazard
        DEM["AWS Terrarium DEM + OSM GeoJSON"] --> Core
        DEM --> Hazard
        Supa["Optional Supabase PostGIS / Realtime"] -.-> Core
    end
```

---

## 🔐 12-Keyword PDF Authentication Flow

TriNetra replaces fragile static logins with **zero-plaintext, officer-issued cryptographic PDF key cards** (`userPassword` AES encryption via `jsPDF` + WebCrypto `SHA-256` challenge verification).

```mermaid
sequenceDiagram
    actor Officer as Command Officer
    participant UI as Liquid Glass Portal
    participant Crypto as WebCrypto & jsPDF
    participant Vault as Browser SHA-256 Vault
    participant App as Command Centre

    rect rgb(38, 35, 32)
        note right of Officer: First-Time Sign Up
        Officer->>UI: Enter Name + Set PDF Password
        UI->>Crypto: crypto.getRandomValues() -> 12 unique keywords
        Crypto->>Vault: Store sha256(name:index:keyword) x12
        Crypto->>Officer: Download TriNetra-KeyCard-name.pdf (password-locked)
    end

    rect rgb(30, 42, 38)
        note right of Officer: Officer Login (5-of-12 Challenge)
        Officer->>UI: Enter Name
        UI->>Crypto: Pick 5 random indices from #1..#12
        Officer->>Officer: Unlock downloaded PDF with password
        Officer->>UI: Type those 5 requested keywords
        UI->>Vault: Verify all 5 SHA-256 position digests
        Vault-->>App: Unlock 10 Command Modules + Live USGS Feeds
    end
```

<details>
<summary><strong>🔍 Peek Inside the Auth & UI Modules</strong></summary>

- [`src/command-centre/utils/officerKeyPdf.ts`](src/command-centre/utils/officerKeyPdf.ts) — `generate12Keywords()`, `pickRandom5Indices()`, `enrollOfficerVault()`, `verifyOfficer5Words()`, `downloadPasswordProtectedKeyPdf()`.
- [`src/command-centre/components/LoginScreen.tsx`](src/command-centre/components/LoginScreen.tsx) — **Warm Basalt (`#121110`) & Alabaster (`#ede8df`) Liquid Glass** card UI (`40px` outer radius, recessed glass wells, zero blue/neon colors, Dark/Light toggle).
- [`src/command-centre/auth/AuthContext.tsx`](src/command-centre/auth/AuthContext.tsx) — `signInWithOfficerChallenge()` + optional Supabase JWT listener.

</details>

---

## 🛰 Command Centre Module Explorer

Every route in `src/command-centre/navigation/routes.ts` serves a distinct operational workflow (zero duplicate maps or placeholder stubs):

<details open>
<summary><strong>Core Command &amp; GIS Operations (4 Modules)</strong></summary>

| Module | Deep Link | Live Inputs &amp; Actions | Source |
| :--- | :--- | :--- | :--- |
| **Overview** | `/#command-centre` | `StatewideMap` (MapLibre/Leaflet), 6 Situation KPI cards, System Alerts, Live USGS Incidents &amp; Disaster Events | [`DashboardOverview.tsx`](src/command-centre/components/DashboardOverview.tsx) |
| **Geographical Intelligence** | `/#command-centre/geographical-intelligence` | District/Mandal/Village drilldown, 28 AP district GeoJSON boundaries, Operational Alert Zones &amp; GeoJSON geometry checks | [`GeographicalIntelligenceView.tsx`](src/command-centre/components/GeographicalIntelligenceView.tsx) |
| **Evidence Inspection** | `/#command-centre/evidence-reports` | Live USGS seismic records + Supabase signed evidence media, provenance tabs, USB ZIP ingest &amp; export | [`EvidenceInspectionView.tsx`](src/command-centre/components/EvidenceInspectionView.tsx) |
| **Analytics &amp; Reports** | `/#command-centre/analytics` | Category, location, severity &amp; status charts, daily trendlines, CSV download &amp; print-ready situation reports | [`AnalyticsReportingView.tsx`](src/command-centre/components/AnalyticsReportingView.tsx) |

</details>

<details>
<summary><strong>Hazard Intelligence &amp; Early Warning Modules (6 Modules)</strong></summary>

| Module | Deep Link | Telemetry &amp; Models | Source |
| :--- | :--- | :--- | :--- |
| **Dam Break &amp; Inundation** | `/#command-centre/dam-break` | Live GloFAS river discharge + AWS DEM terrain profile, wave propagation &amp; settlement evacuation camps | [`DamBreakIntelligence.tsx`](src/command-centre/components/intelligence/DamBreakIntelligence.tsx) |
| **Flash Flood Intelligence** | `/#command-centre/flash-flood` | Catchment risk scoring from Open-Meteo 3h rain + soil moisture + AWS Terrarium terrain slope | [`FlashFloodIntelligence.tsx`](src/command-centre/components/intelligence/FlashFloodIntelligence.tsx) |
| **Heatwave &amp; Thermal Stress** | `/#command-centre/heatwave` | APSDMA 28-district baseline + batch Open-Meteo temperature/RH &amp; Human Heat Index advisories | [`HeatwaveIntelligence.tsx`](src/command-centre/components/intelligence/HeatwaveIntelligence.tsx) |
| **Rainfall &amp; Inundation EWS** | `/#command-centre/rainfall-ews` | Live RainViewer animated Doppler radar tiles + 72h precipitation forecast &amp; IMD thresholds | [`RainfallIntelligence.tsx`](src/command-centre/components/intelligence/RainfallIntelligence.tsx) |
| **Urban Flood Nowcasting** | `/#command-centre/urban-flood` | Drainage bottlenecks, verified OSM hospital overlays (`/geodata/unified_hospitals.geojson`) &amp; corridor states | [`UrbanFloodIntelligence.tsx`](src/command-centre/components/intelligence/UrbanFloodIntelligence.tsx) |
| **Landslide Risk Monitor** | `/#command-centre/landslide` | Ghat &amp; fault corridor susceptibility combining Open-Meteo moisture with AWS DEM slope gradients | [`LandslideIntelligence.tsx`](src/command-centre/components/intelligence/LandslideIntelligence.tsx) |

</details>

<details>
<summary><strong>🔔 Live 24h USGS Earthquake Monitor &amp; Desktop Notifications</strong></summary>

Implemented in [`NotificationPanel.tsx`](src/command-centre/components/NotificationPanel.tsx) &amp; [`App.tsx`](src/command-centre/App.tsx):
1. Seeds past-24h seismic events from `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson`.
2. Polls automatically every **60 seconds** (or on demand via **Check USGS feed now**).
3. Filterable between **`All 24h`** (global M4.5+) and **`India 24h`** (`6°–36°N, 68°–98°E`), displaying depth, MMI, lat/lon coordinates, and direct USGS Event Page links.
4. Optional **Enable Live Alerts** switch triggers native Desktop Browser `Notification` popups for newly detected quakes.

</details>

---

## 🌍 India Earthquake Scenarios

Interactive query parameters control both the **Globe Story** scenario and accessibility rendering modes:

| Scenario / Mode | URL / Flag | Region &amp; Event Specs | Reference Source |
| :--- | :--- | :--- | :--- |
| **Assam Earthquake** *(default)* | `/?scenario=assam` | Guwahati–Udalguri · **M 5.5** crustal quake · `29 km` depth · `14 Sep 2025` · MMI `6.2` | [`us7000qw56`](src/data/scenario.ts) |
| **Dharamsala Earthquake** | `/?scenario=dharamsala` | Dharamsala, HP · **M 5.0** Himalayan thrust · `10 km` depth · `24 Dec 2026` · Dhauladhar belt | [`us7000u8c3`](src/data/scenario.ts) |
| **No-WebGL Fallback** | `/?nogl` | Static storytelling layout for headless or WebGL-disabled browsers | [`Fallback.tsx`](src/ui/Fallback.tsx) |
| **Reduced Motion** | `/?still` | Accessibility mode disabling continuous scroll/camera tweening | [`state.ts`](src/state.ts) |

---

## 🧪 Live Telemetry APIs & Playground

TriNetra fetches real-world environmental & seismic feeds directly at runtime (zero hardcoded fallback records):

<details>
<summary><strong>📡 Click to inspect &amp; test the exact live API queries in PowerShell / Bash</strong></summary>

### 1. USGS India Seismic Events (FDSN GeoJSON)
Used by Overview, Analytics & Evidence Inspection ([`usgsEarthquakes.ts`](src/command-centre/services/usgsEarthquakes.ts)):
```bash
curl "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=6&maxlatitude=36&minlongitude=68&maxlongitude=98&minmagnitude=4.0&orderby=time&limit=15"
```

### 2. USGS Past 24-Hour Global & Regional Live Feed
Polled every 60 seconds by the Notification Monitor:
```bash
curl "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
```

### 3. Open-Meteo Telemetry & RainViewer Radar
Used across Dam Break, Flash Flood, Heatwave, Rainfall EWS, Urban Flood & Landslide modules:
```bash
# Open-Meteo current weather + soil moisture (Guwahati)
curl "https://api.open-meteo.com/v1/forecast?latitude=26.1445&longitude=91.7362&current=temperature_2m,relative_humidity_2m,precipitation&hourly=soil_moisture_0_to_1cm"

# RainViewer live radar frames JSON
curl "https://api.rainviewer.com/public/weather-maps.json"
```

</details>

---

## 🗂 Repository & Workspace Explorer

<details>
<summary><strong>📁 Click to expand full file &amp; package map</strong></summary>

```text
H-E-R-O/
├── src/
│   ├── App.tsx                         # Root switcher: Globe Story <-> Command Centre Gate
│   ├── state.ts                        # Reactive store & theme state (trinetra-theme)
│   ├── styles.css                      # Tailwind v4 tokens, Liquid Glass CSS & dark/light palettes
│   ├── data/
│   │   ├── scenario.ts                 # Assam & Dharamsala earthquake metadata & APP routes
│   │   └── load.ts                     # Binary DEM, OSM road, building & overlay loaders
│   ├── story/
│   │   ├── journey.ts                  # Scroll timeline camera & layer cue keyframes
│   │   └── scroll.ts                   # Lenis + GSAP ScrollTrigger & refreshScroll() unlock
│   ├── scene/                          # R3F 3D Earth Globe, Terrain shaders, Buildings & Labels
│   ├── ui/                             # Opening, Chrome, Story, Inspector, Problem & Fallback UI
│   └── command-centre/
│       ├── App.tsx                     # CommandCentreGate + AuthenticatedCommandCentre
│       ├── auth/AuthContext.tsx        # Officer Challenge verification + optional Supabase auth
│       ├── utils/officerKeyPdf.ts      # 12-keyword WebCrypto + SHA-256 vault + encrypted jsPDF
│       ├── navigation/routes.ts        # 10 active Command Centre route definitions
│       ├── services/
│       │   ├── usgsEarthquakes.ts      # Live USGS India FDSN + 24h all_day.geojson feed
│       │   └── intelligence/           # OpenMeteoService, RainViewerService, TerrariumElevation
│       └── components/
│           ├── LoginScreen.tsx         # Warm Basalt & Alabaster Liquid Glass Login / Sign Up
│           ├── NotificationPanel.tsx   # 24h live earthquake alerts & desktop push controller
│           ├── DashboardOverview.tsx   # KPI grid, StatewideMap, Alerts, Incidents & Events
│           ├── GeographicalIntelligenceView.tsx
│           ├── EvidenceInspectionView.tsx
│           ├── AnalyticsReportingView.tsx
│           └── intelligence/           # 6 Hazard intelligence suites (Dam, Flash, Heat, Rain, Urban, Landslide)
├── packages/                           # Workspace packages (@trinetra/api-client, configuration, shared-types, shared-ui, validation)
├── public/
│   ├── assets/landing/                 # Prebuilt Assam & Dharamsala GIS elevation/imagery packs
│   └── geodata/                        # ap_districts.geojson, kakinada_roads.geojson, unified_hospitals.geojson
├── scripts/geodata/                    # india-earthquake.mjs deterministic GIS generator
└── backend/                            # Supabase PostGIS SQL migrations & geospatial services
```

</details>

---

<div align="center">

### Tech Stack Matrix

| Domain | Stack |
| :--- | :--- |
| **UI & Build** | React 19.3 &nbsp;·&nbsp; TypeScript 7.1 &nbsp;·&nbsp; Vite 8.4 &nbsp;·&nbsp; Tailwind CSS v4 &nbsp;·&nbsp; Lucide React |
| **3D & Motion** | Three.js 0.188 &nbsp;·&nbsp; React Three Fiber 9.8 &nbsp;·&nbsp; GSAP ScrollTrigger &nbsp;·&nbsp; Lenis 1.3 |
| **Mapping & GIS** | MapLibre GL JS 6.23 &nbsp;·&nbsp; Leaflet 1.9 &nbsp;·&nbsp; GeoJSON &nbsp;·&nbsp; AWS Terrain Terrarium DEM |
| **Security & PDF** | Web Crypto API (`SHA-256`, `getRandomValues`) &nbsp;·&nbsp; jsPDF 4.2 (Encrypted PDF) &nbsp;·&nbsp; DOMPurify |
| **Live Data & DB** | USGS Earthquake API &nbsp;·&nbsp; Open-Meteo &nbsp;·&nbsp; RainViewer &nbsp;·&nbsp; Supabase PostGIS &amp; Realtime |

<br />

*Elevation, building footprints, road networks, hospitals, and earthquake data originate from **AWS Terrain Tiles**, **OpenStreetMap**, and **USGS Earthquake Hazards** (`us7000qw56`, `us7000u8c3`). Routes and exposure scores are modeled for situational visualization and are not certified for operational emergency dispatch. Full credits live in [`src/ui/Problem.tsx`](src/ui/Problem.tsx) &amp; [`manifest.json`](public/assets/landing/manifest.json).*

</div>
