import { APP, IS_VIJAYAWADA } from '../data/scenario';
import { Go, Logo } from './bits';

const SRC: [string, string, string][] = [
  ['Copernicus EMS, EMSR696', 'https://mapping.emergency.copernicus.eu/activations/EMSR696', 'Damage grades, flood extent, roads'],
  ['Copernicus Sentinel-2', 'https://registry.opendata.aws/sentinel-2-l2a-cogs/', 'Before and after imagery'],
  ['OpenStreetMap', 'https://www.openstreetmap.org/copyright', '© contributors, ODbL'],
  ['NASA GIBS', 'https://nasa-gibs.github.io/gibs-api-docs/', 'Earth, night lights, storm'],
  ['Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/', 'Elevation, Mapzen and partners'],
  ['Natural Earth', 'https://www.naturalearthdata.com/', 'Country outlines'],
];
const MODELS: [string, string][] = [
  ['Earth clouds by AirStudios, CC BY 4.0', 'https://sketchfab.com/3d-models/earth-5f9c35be31a047928eace8b415a8ee3a'],
  ['Satellite by DjalalxJay, CC BY 4.0', 'https://sketchfab.com/3d-models/simple-satellite-low-poly-free-f23b484cda664f1cb91b4f62ea5ef8bf'],
];
const TASKS: [string, string][] = [
  ['Read images and text together', 'Satellite scenes, field photographs and ground reports feed one assessment.'],
  ['Grade the damage', 'Each structure gets a damage class with a stated confidence.'],
  ['Put it on the map', 'Findings sit beside flood extent, roads and hospitals, so response can be planned.'],
  ['Say when it is unsure', 'Conflicting evidence goes to a person instead of being averaged away.'],
];
const link = 'underline decoration-dusk/50 underline-offset-4 hover:decoration-signal';

/** Closes the page: the brief this project answers. The licences of the data and models require the credits below it. */
export function Problem() {
  return (
    <section id="problem" aria-labelledby="h-problem" className="relative rounded-t-[36px] bg-deep px-5 pb-12 pt-20 md:rounded-t-[56px] md:px-10 md:pt-28 lg:px-16">
      <div className="mx-auto max-w-[78rem]">
        <p className="text-[1.0625rem] font-medium text-accent">Problem Statement 04, IGNITE 2026</p>
        <h2 id="h-problem" className="d2 mt-4 max-w-[62rem] md:!text-[clamp(2.4rem,4.6vw,4.5rem)]">Multimodal Disaster Intelligence and Geospatial Damage Assessment Engine</h2>

        <div className="mt-12 grid gap-4 md:mt-16 md:grid-cols-12 md:gap-5">
          <div className="card flex flex-col justify-between gap-12 md:col-span-7">
            <h3 className="d3 max-w-[26rem]">After a disaster, the evidence arrives in pieces.</h3>
            <p className="lede max-w-[36rem]">Satellite images, field photographs, ground reports and maps come from different sources at different times. They vary in quality, and two of them can disagree about the same building.</p>
          </div>
          <figure className="card flex flex-col justify-between gap-8 md:col-span-5">
            <dl className="grid gap-2.5">
              <div className="flex items-center justify-between rounded-full bg-fill py-3 pl-5 pr-3"><dt className="font-medium">Image evidence</dt><dd className="rounded-full bg-lost/15 px-3.5 py-1 text-[0.9rem] font-medium text-lost-t">Destroyed</dd></div>
              <div className="flex items-center justify-between rounded-full bg-fill py-3 pl-5 pr-3"><dt className="font-medium">Ground report</dt><dd className="rounded-full bg-minor/15 px-3.5 py-1 text-[0.9rem] font-medium text-minor">Minor</dd></div>
            </dl>
            <figcaption><b className="d3 block">Held for a person to check.</b><span className="meta mt-2 block">Illustrative example, from the fusion scene above.</span></figcaption>
          </figure>
          <div className="card flex flex-col justify-between gap-10 md:col-span-4">
            <b className="text-[clamp(3.4rem,6vw,5.5rem)] font-medium leading-none tracking-[-0.045em]">{IS_VIJAYAWADA ? '33,111' : '3,979'}</b>
            <p className="lede">{IS_VIJAYAWADA ? <>structures graded in Vijayawada after the 2024 flood, 14,962 severely inundated. <span className="text-dusk">OSM + NRSC/Budameru model.</span></> : <>buildings graded in Derna after the 2023 flood, 876 of them destroyed. <span className="text-dusk">Copernicus EMSR696.</span></>}</p>
          </div>
          <div className="card md:col-span-8">
            <h3 className="d3">What the engine has to do</h3>
            <dl className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">{TASKS.map(([t, d]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="mt-1 leading-relaxed text-mist">{d}</dd></div>)}</dl>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
          <Logo className="text-[1.6rem]" />
          <Go href={APP.command} className="btn btn-solid" arrow>Open Command Centre</Go>
        </div>
        <details id="attribution" className="credits mt-10 border-t border-line pt-3">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[0.9rem] font-medium text-mist hover:text-paper"><svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m4 2 4 4-4 4" /></svg>Data and model credits</summary>
          <ul className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{SRC.map(([n, h, d]) => <li key={n}><a href={h} target="_blank" rel="noreferrer" className={`text-[0.9rem] ${link}`}>{n}</a><span className="meta block">{d}</span></li>)}</ul>
          <p className="meta mt-5">3D models: {MODELS.map(([n, h], i) => <span key={n}>{i > 0 && '. '}<a href={h} target="_blank" rel="noreferrer" className={link}>{n}</a></span>)}. Contains modified Copernicus Sentinel data 2023.</p>
        </details>
        <p className="meta mt-3">{IS_VIJAYAWADA ? 'Vijayawada' : 'Derna'} is a real place and this was a real disaster. The fusion scene uses a stock building model and invented values, labelled where they appear. Nothing here is for operational use.</p>
      </div>
    </section>
  );
}
