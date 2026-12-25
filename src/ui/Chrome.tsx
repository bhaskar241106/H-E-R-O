import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { APP, IS_VIJAYAWADA, SCENARIO, SCENARIO_ID, switchScenario } from '../data/scenario';
import { CHAPTERS, type ChapterId } from '../story/journey';
import { goTo } from '../story/scroll';
import { rt, setTheme, setUI, useUI } from '../state';
import { Go, Logo, Segmented, ThemeToggle } from './bits';

const NAV: { label: string; id: ChapterId }[] = [
  { label: 'Overview', id: 'overview' }, { label: 'Intelligence', id: 'intelligence' }, { label: 'Evidence Fusion', id: 'fusion' }, { label: 'Geospatial', id: 'geospatial' }, { label: 'Platform', id: 'platform' },
];
const owner = (c: number): ChapterId => (c < 4 ? 'overview' : CHAPTERS[c].id);

export function Nav() {
  const chapter = useUI((u) => u.chapter), theme = useUI((u) => u.theme); const [open, setOpen] = useState(false); const compact = chapter > 0, current = owner(chapter);
  const row = useRef<HTMLElement>(null), pill = useRef<HTMLElement>(null);
  const go = (id: ChapterId) => { setOpen(false); goTo(id); };
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open]);
  // One pill slides to the current section. It is measured, so it survives font loading and resizing.
  useLayoutEffect(() => {
    const place = () => { const el = row.current?.querySelector<HTMLElement>('[aria-current]'); if (!el || !pill.current || !el.offsetWidth) return; pill.current.style.transform = `translateX(${el.offsetLeft}px)`; pill.current.style.width = `${el.offsetWidth}px`; };
    place(); const o = new ResizeObserver(place); o.observe(row.current!); return () => o.disconnect();
  }, [current]);
  return (
    <header className={`pointer-events-none fixed inset-x-0 top-0 z-40 px-3 transition-[padding] duration-500 ease-out-soft ${compact ? 'pt-3' : 'pt-3 md:pt-5'}`}>
      <div className="bar pointer-events-auto mx-auto flex h-[60px] items-center justify-between gap-3 pl-5 pr-2.5 lg:w-fit lg:gap-5 lg:pl-6 lg:pr-2.5 xl:gap-7">
        <a href="#overview" onClick={(e) => { e.preventDefault(); go('overview'); }} className="flex min-h-11 items-center rounded-full" aria-label="Sentry, back to the start"><Logo /></a>
        <nav ref={row} aria-label="Main" className="relative hidden items-center gap-1 lg:flex">
          <i ref={pill} aria-hidden className="bar-pill" />
          {NAV.map((n) => <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); go(n.id); }} className="bar-link">{n.label}</a>)}
        </nav>
        <div className="flex items-center gap-1">
          <div className="mr-1 hidden md:block"><Segmented label="Scenario" value={SCENARIO_ID} options={[['derna', 'Derna'], ['vijayawada', 'Vijayawada']]} set={switchScenario} /></div>
          <ThemeToggle className="mr-1 hidden sm:grid" />
          <Go href={APP.command} className="bar-cta">Launch App</Go>
          <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center rounded-full lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'}>
            <span className="relative block h-3 w-5"><i className={`absolute inset-x-0 top-0 h-0.5 rounded-full bg-paper transition-transform duration-300 ${open ? 'translate-y-[5px] rotate-45' : ''}`} /><i className={`absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-paper transition-transform duration-300 ${open ? '-translate-y-[5px] -rotate-45' : ''}`} /></span>
          </button>
        </div>
      </div>
      {open && <nav id="menu" aria-label="Main" className="bar bar-menu pointer-events-auto mt-2 flex flex-col gap-1 p-2.5 lg:hidden">{NAV.map((n) => <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); go(n.id); }} className="rounded-full px-5 py-3 text-lg font-medium active:bg-fill aria-[current]:bg-fill">{n.label}</a>)}<div className="mt-1 md:hidden"><Segmented label="Scenario" value={SCENARIO_ID} options={[['derna', 'Derna'], ['vijayawada', 'Vijayawada']]} set={switchScenario} /></div><div className="mt-1 sm:hidden"><Segmented label="Theme" value={theme} options={[['dark', 'Dark'], ['light', 'Light']]} set={setTheme} /></div></nav>}
    </header>
  );
}

const SOURCES: Record<ChapterId, string> = {
  overview: 'Earth: NASA Blue Marble and Black Marble',
  locate: `Storm: ${SCENARIO.storm.sensor}, ${SCENARIO.storm.when}, NASA GIBS`,
  imagery: 'Imagery: Copernicus Sentinel-2 L2A, 10 m',
  twin: IS_VIJAYAWADA ? 'Impact: Sentinel-1 SAR & DEM flood model. Footprints: OpenStreetMap' : 'Damage: Copernicus EMS EMSR696. Footprints: OpenStreetMap',
  intelligence: 'Conceptual view. No processing job is running',
  fusion: `Illustrative 3D model and values. Not a building in ${IS_VIJAYAWADA ? 'Vijayawada' : 'Derna'}`,
  geospatial: IS_VIJAYAWADA ? 'Flood: NRSC/Budameru basin model. Routes computed on OpenStreetMap roads' : 'Damage: EMSR696. Routes computed on OpenStreetMap roads',
  platform: 'Earth: NASA Blue Marble and Black Marble',
};

const fmt = (km: number) => (km >= 100 ? `${(Math.round(km / 10) * 10).toLocaleString('en-US')} km` : km >= 1 ? `${km.toFixed(1)} km` : `${Math.round(km * 1000)} m`);

export function Hud() {
  const chapter = useUI((u) => u.chapter), paused = useUI((u) => u.paused), gl = useUI((u) => u.webgl); const alt = useRef<HTMLSpanElement>(null); const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    let id = 0, last = ''; const loop = () => { id = requestAnimationFrame(loop); const s = fmt(rt.altitudeKm); if (s !== last && alt.current) { alt.current.textContent = s; last = s; } if (bar.current) bar.current.style.transform = `scaleY(${Math.min(1, rt.t / 17.8).toFixed(4)})`; };
    id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id);
  }, []);
  const id = CHAPTERS[chapter].id;
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-[29] h-32 bg-gradient-to-t from-ink/85 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between gap-4 px-5 pb-4 md:px-10 md:pb-6">
        <p className="meta flex min-w-0 flex-wrap items-baseline gap-x-5">
          {gl && <span className="whitespace-nowrap text-paper"><span className="text-dusk">Altitude </span><span ref={alt} className="font-semibold" /></span>}
          <span className="hidden sm:inline">{SOURCES[id]}</span>
        </p>
        <div className="sheet pointer-events-auto flex shrink-0 items-center !rounded-full px-1">
          {chapter < 7 && <button type="button" onClick={() => goTo('platform')} className="min-h-11 rounded-full px-4 text-[0.875rem] font-medium text-mist hover:text-paper">Skip intro</button>}
          <button type="button" onClick={() => goTo('overview')} aria-label="Replay from the start" title="Replay" className="grid h-11 w-11 place-items-center rounded-full text-mist hover:text-paper"><svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.4h3.4" /></svg></button>
          {gl && <button type="button" onClick={() => setUI({ paused: !paused })} aria-pressed={paused} aria-label={paused ? 'Resume ambient motion' : 'Pause ambient motion'} title={paused ? 'Resume motion' : 'Pause motion'} className="grid h-11 w-11 place-items-center rounded-full text-mist hover:text-paper"><svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>{paused ? <path d="M6 4.2v11.6L15.5 10z" /> : <path d="M5.5 4.5h3v11h-3zM11.5 4.5h3v11h-3z" />}</svg></button>}
        </div>
      </div>
      <nav aria-label="Chapters" className="sheet fixed right-4 top-1/2 z-30 hidden w-8 -translate-y-1/2 !rounded-full py-2 md:block lg:right-7">
        <span aria-hidden className="absolute bottom-6 left-1/2 top-6 w-px -translate-x-1/2 bg-dusk/30"><i ref={bar} className="block h-full w-full origin-top bg-signal" /></span>
        <ol>
          {CHAPTERS.map((c, i) => <li key={c.id}><button type="button" onClick={() => goTo(c.id)} aria-current={i === chapter ? 'step' : undefined} className="group relative grid h-9 w-full place-items-center rounded-full">
            <span className={`sheet pointer-events-none absolute right-10 whitespace-nowrap !rounded-full px-3 py-1 text-[0.8125rem] font-medium transition-opacity duration-300 ${i === chapter ? 'opacity-0 xl:opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>{c.label}</span>
            <i className={`relative z-10 block rounded-full transition-all duration-300 ${i === chapter ? 'h-[11px] w-[11px] border-2 border-signal bg-ink' : 'h-1.5 w-1.5 bg-dusk group-hover:bg-paper'}`} />
          </button></li>)}
        </ol>
      </nav>
    </>
  );
}
