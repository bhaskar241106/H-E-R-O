<div align="center">

# H-E-R-O — Hybrid Emergency Response & Operations
### State-Level Seismic GIS (**TRINETRA**) &nbsp;·&nbsp; Offline-First District & Field Mesh (**HERO**)

[![State Dashboard](https://img.shields.io/badge/TRINETRA-State_Dashboard-0B2348?style=for-the-badge)](trinetra/)
[![District & Field](https://img.shields.io/badge/HERO-District_%26_Field_Mesh-1557A6?style=for-the-badge)](hero/)
[![Offline Transport](https://img.shields.io/badge/Offline_Mesh-Wi--Fi_Router_%2B_P2P__CLUSTER-1AA64A?style=for-the-badge)](#mesh-routing--offline-communication)
[![Android APK](https://img.shields.io/badge/Android_APK-HERO_Police_v1.7-EA580C?style=for-the-badge)](hero/apks/HERO_Police_v1.7_Earthquake.apk)

[Repository Structure](#-repository-structure) •
[Validated Architecture](#-independent-academic--technical-validation) •
[Mesh Routing](#-mesh-routing--offline-communication) •
[Run TRINETRA (State)](#-running-trinetra-state-dashboard) •
[Run HERO (Offline District)](#-running-hero-offline-district--mobile-mesh) •
[Android APK](#-android-apk-hero-police)

</div>

---

## 📦 Repository Structure

This repository combines the **two operational tiers** of the disaster management platform into two self-contained folders:

| Folder | Operational Tier | Purpose & Stack |
| :--- | :--- | :--- |
| [`trinetra/`](trinetra) | **State-Level Dashboard** | Scroll-choreographed 3D Seismic GIS Globe, 12-Keyword Encrypted PDF Officer Auth, live 24h USGS / Open-Meteo / RainViewer telemetry, and 10 Hazard EWS Command Modules (`React 19 + Vite + Three.js + MapLibre`). |
| [`hero/`](hero) | **District & Field Offline Mesh** | Offline-first **Srikakulam (`d_skl`) District Command** (Windows Desktop / Local Web) + **HERO Police** Android APK (`Node.js + Express + Socket.IO + SQLite + Next.js + Capacitor + Nearby Connections`). |

---

## 🧭 System Architecture (Validated)

```mermaid
flowchart TB
    subgraph State["1 · TRINETRA — State-Level Dashboard (trinetra/)"]
        Globe["3D Seismic GIS Globe + 12-Keyword PDF Vault"]
        EWS["10 Hazard EWS Modules + Live USGS / Open-Meteo / RainViewer"]
        Globe --> EWS
    end

    subgraph District["2 · HERO — Offline District Command (hero/)"]
        Node["District Command Node (Express + Socket.IO + SQLite :5001)"]
        UI["Srikakulam District Command UI (:3005 / Windows Electron)"]
        Node <--> UI
    end

    subgraph Field["3 · HERO Police Field Mesh (Android APK)"]
        P1["Responder P1 (HERO Police APK)"]
        P2["Responder P2 (HERO Police APK)"]
        P1 <-- "Wi-Fi Direct + BLE (P2P_CLUSTER)" --> P2
    end

    Router["No-Internet Wi-Fi Router (Local LAN Bridge)"]
    P1 <-- "LAN IP :5001" --> Router
    P2 <-- "LAN IP :5001" --> Router
    Router <--> Node
    District -. "Optional Online Sync" .-> State
```

---

## 🎓 Independent Academic & Technical Validation

The **HERO** project architecture, GIS integration, data management, and prototype workflow were independently reviewed and validated:

| Reviewer | Affiliation | Date | Focus | Links |
| :--- | :--- | :--- | :--- | :--- |
| **Dr. Munaga H. M. Krishna Prasad** | Professor, Dept. of CSE, UCEK (A), JNTU Kakinada | 16 Dec 2026 | Data mining, incident management, GIS, distributed systems | [Profile](https://sites.google.com/view/munaga71) · [Certificate](https://github.com/srinivas191206/HERO/blob/main/mhm.png) |
| **Dr. T. Suryanarayana** | Former Professor, Dept. of Geology, Wollo University, Ethiopia | 2 Dec 2026 | GIS integration, disaster management, practical applicability | [Scholar](https://scholar.google.com/citations?user=xUlo6D4AAAAJ&hl=en) · [Certificate](https://github.com/srinivas191206/HERO/blob/main/drsurya.png) |
| **Dr. Regonda Nagaraju** | Associate Professor (Gr. 2), SCOPE, VIT-AP University | 2 Dec 2026 | Software architecture, data management, technical feasibility | [Scholar](https://scholar.google.com/citations?user=0ArIhSUAAAAJ&hl=en) · [Certificate](https://github.com/srinivas191206/HERO/blob/main/vitap.png) |

---

## 📡 Mesh Routing & Offline Communication

When an earthquake disrupts cellular towers and internet connectivity, **HERO** (`hero/`) bridges communication across two offline layers:

1. **Layer 1 — No-Network Wi-Fi Router Bridge (`:5001`):**
   - A standard Wi-Fi router (with **no internet/WAN cable**) creates a local LAN between the District Command laptop and field phones.
   - The laptop runs the embedded Node.js + Socket.IO + SQLite server on port `5001` and prints its LAN IP (e.g. `10.10.71.59` or `192.168.1.10`).
   - Every phone enters that **same laptop IP** on the HERO Police login screen to exchange **1-to-1 chat**, **tactical channel messages** (`#alpha-rescue`, `#bravo-medical`, `#charlie-logistics`, `#delta-engineering`), **Push-to-Talk (PTT) live voice**, **earthquake photo reports**, **SOS alerts**, **relief resource counts**, and **ATAK map markers/routes** in real time.

2. **Layer 2 — Direct Phone-to-Phone P2P Mesh (`Google Nearby Connections P2P_CLUSTER`):**
   - Phones out of Wi-Fi router range keep **Bluetooth, Wi-Fi, and Location ON** (no internet needed) and enable **Peer Mesh** in the **Report** tab.
   - Phones discover nearby units directly over Wi-Fi Direct / BLE and exchange JSON bundles (offline incidents, 1-to-1 chat, receipts).
   - When any relay phone returns to the Wi-Fi router, it syncs queued bundles to `:5001` and updates **Network Blind Spot Detection** (`Direct Wi-Fi`, `Via Relay Node`, or `Blind Spot`).

---

## 🚀 Running TRINETRA (State Dashboard)

> Requires **Node.js `20.19+` or `22.12+`**.

```bash
cd trinetra
npm install
npm run dev
```
Open **`http://localhost:5173/`** to access the **3D Seismic GIS Globe** and **10-Module State Command Centre** (see [`trinetra/README.md`](trinetra/README.md) for full module details).

---

## 🛠️ Running HERO (Offline District & Mobile Mesh)

### 1. Install Dependencies (One-Time)
```bash
cd hero/backend && npm install && npm run build
cd ../frontend && npm install
```

### 2. Start on Your Laptop (Zero Internet Required)

**Mac / Linux (2 Terminals):**
```bash
# Terminal 1 — Start Srikakulam District Node (:5001)
cd hero/backend
node dist/index.js
```
*(Note the `LAN IPs:` printed in Terminal 1, e.g. `10.10.71.59`.)*
```bash
# Terminal 2 — Start District Command UI (:3005)
cd hero/frontend
npm run dev
```

**Windows (One-Click or Command Prompt):**
```bat
cd hero
start_hero_offline.bat
```
*(To package the Windows Desktop `.exe`: `cd hero/frontend && npm run build && npm run electron:package`.)*

### 3. Connect Phones Over a No-Network Wi-Fi Router
1. Connect your **Laptop** and **Android Phone(s)** to the **same Wi-Fi router** (no internet/WAN required).
2. Find your laptop's Wi-Fi IP (`ipconfig getifaddr en0` on Mac, or `ipconfig` on Windows).
3. On the **HERO Police** phone app login screen:
   - Enter the laptop's IP in **Laptop / District Server IP** at the bottom → tap **Save IP**.
   - Log in with:
     - **Phone 1:** `p1` / `police`
     - **Phone 2:** `p2` / `police`
4. On the **Laptop** (`http://localhost:3005/login`), log in with:
   - **District Command:** `admin` / `police`

---

## 📱 Android APK (HERO Police)

- **APK Path:** [`hero/apks/HERO_Police_v1.7_Earthquake.apk`](hero/apks/HERO_Police_v1.7_Earthquake.apk)
- **Rebuild & Install via USB Debugging:**
  ```bash
  cd hero/frontend
  npm run build
  npx cap sync android
  cd android
  ./gradlew assemblePoliceDebug
  adb install -r app/build/outputs/apk/police/debug/app-police-debug.apk
  ```

---

## ✅ Step-by-Step Offline Verification Checklist

1. **Smart Earthquake Reporting (`Report` tab):** Select damage category + severity + photo + GPS → verify it appears live in **Live Operations** and on the **Satellite Map** on the laptop.
2. **1-to-1 & Channel Chat (`Chat` tab):** Send a direct message between `p1` and `p2` or on `#alpha-rescue` / **District Command (HQ)** → verify instant delivery with read receipts.
3. **Live PTT Voice (`Radio` tab):** Hold the mic button on `p1` → click anywhere on the laptop dashboard to unlock browser audio and hear live voice in **Mesh Comms & Evidence**.
4. **Relief & Blind Spots (`Relief` tab):** Report available vs. shortage counts (Ambulances, Medical Kits, Rescue Gear, Water, Food, Shelter) and verify **District Resources** + **Blind Spot** status on `/command`.
5. **ATAK Satellite Map (`Map` tab):** Drop **Spot Markers**, measure **Range & Bearing**, draw **Shared Routes**, or import **KML/GeoJSON** overlays; switch between **OSM** and **Satellite** on mobile.
