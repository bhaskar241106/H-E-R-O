# Sentry landing page

A scroll-driven 3D story: space, Storm Daniel, Derna before and after the flood, the damage twin, the pipeline, evidence fusion, the response map, and the product.

## Run

```powershell
npm install
```
```powershell
npm run dev
```

The page needs Node.js 20.19+ or 22.12+ and a local server: opening `index.html` by double-click shows a blank page. `dist/` in the zip is the finished site; upload its contents to the root of any static host.

`npm run build` writes a static site to `dist/`. `npm run preview` serves it. `npm run typecheck` checks types.

## Connect the real application

Copy `.env.example` to `.env` and set `VITE_RESQ_APP_URL`. The launch buttons then go to your app. Without it they open the Command Centre built into this page.

| Variable | Default | Used by |
| --- | --- | --- |
| `VITE_RESQ_APP_URL` | empty | All product links |
| `VITE_RESQ_ROUTE_COMMAND` | `/command-centre` | Launch App, Enter Command Centre, Launch Sentry |
| `VITE_RESQ_ROUTE_MAP` | `/map/3d` | Explore 3D links |
| `VITE_RESQ_ROUTE_FUSION` | `/fusion` | View Fusion Dashboard |

## Where things are

- `src/story/journey.ts`: every camera move and scene cue, on one clock measured in screens scrolled. Start here to change pacing.
- `src/ui/Story.tsx`: all copy. `src/ui/Explorer.tsx`: the Command Centre.
- `src/scene/`: globe, terrain, buildings, pipeline sheets, fusion set, map layers.
- `src/data/scenario.ts`: scenario facts, each copied from its source.
- `public/assets/landing/manifest.json`: source, licence and purpose of every asset.
- `scripts/geodata/`: how the data files were made. They need the raw downloads and are not part of the build.

## Useful addresses

- `/#command-centre` opens the Command Centre directly.
- `/?nogl` shows the version for browsers without WebGL.
- `/?still` shows the reduced-motion version.

## What is real and what is not

Imagery, damage grades, flood extent and road damage are published data for the Derna flood of September 2023. Fusion scores, the ground report, the building and the drone are illustrative and labelled on the page. No model runs anywhere on this page. Routes are computed on mapped roads and are not for operational use.

## Look and themes

- Font: Albert Sans, bundled. Logo: `Mark` and `Logo` in `src/ui/bits.tsx`; standalone files in `public/assets/landing/branding/`.
- Dark and light palettes are the two token blocks at the top of `src/styles.css`. The 3D scene follows through the `uLight` uniform in `src/scene/geo.ts`.
- First visit opens in dark. The visitor's choice is kept in `localStorage` under `sentry-theme`.
- The closing problem statement and the required data credits are in `src/ui/Problem.tsx`.
