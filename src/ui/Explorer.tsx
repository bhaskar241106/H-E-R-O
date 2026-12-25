import { useEffect, useRef, useState } from 'react';
import { loadGround, type Layers } from '../data/load';
import { SCENARIO } from '../data/scenario';
import { setMode } from '../story/scroll';
import { setUI, useUI } from '../state';
import { flyTo } from '../scene/Rig';
import { LayerToggles, Logo, Segmented, ThemeToggle } from './bits';
import { Inspector } from './Inspector';

const VIEWS = [['analysis', 'Analysis'], ['before', 'Before GIS'], ['after', 'After GIS']] as const;
/** The Command Centre bundled with this page: the same scene, handed to the visitor. */
export default function Explorer() {
  const ready = useUI((u) => u.detailReady), view = useUI((u) => u.view), zone = useUI((u) => u.zone); const [data, setData] = useState<Layers | null>(null); const head = useRef<HTMLHeadingElement>(null); const [open, setOpen] = useState(innerWidth > 760);
  useEffect(() => { head.current?.focus(); loadGround().then((g) => setData(g.layers)).catch(() => {}); const k = (e: KeyboardEvent) => e.key === 'Escape' && setMode('film'); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const zones = data?.zones.slice(0, 6) ?? [], max = zones[0]?.destroyed ?? 1, counts = data?.counts;
  return (
    <div role="region" aria-label="Command Centre" className="pointer-events-none fixed inset-0 z-50">
      <div className="pointer-events-none flex h-16 items-center justify-between bg-gradient-to-b from-ink/90 to-transparent px-5 md:px-8">
        <Logo />
        <div className="pointer-events-auto flex items-center gap-2"><ThemeToggle className="bg-fill backdrop-blur-xl" /><button type="button" onClick={() => setMode('film')} className="btn btn-line !min-h-10 !px-5 !text-[0.9rem]">Back to the story</button></div>
      </div>
      <aside className="sheet pointer-events-auto absolute inset-x-4 bottom-4 flex max-h-[52vh] overflow-hidden md:inset-x-auto md:bottom-6 md:left-8 md:top-20 md:max-h-none md:w-[21.5rem]">
        <div className="scroller my-5 min-h-0 w-full overflow-y-auto overscroll-contain px-5">
        <div className="flex items-start justify-between">
          <div><h1 ref={head} tabIndex={-1} className="d3 !text-[1.45rem] outline-none">Command Centre</h1><p className="meta mt-1">{SCENARIO.name}, {SCENARIO.eventDate}</p></div>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-10 px-2 text-[0.875rem] font-medium text-mist md:hidden">{open ? 'Less' : 'More'}</button>
        </div>
        {open && <>
          <dl className="mt-5 grid grid-cols-2 gap-4">
            {[['Severe', counts?.destroyed ?? 0, 'var(--color-lost)'], ['Damaged', counts?.damaged ?? 0, 'var(--color-major)']].map(([k, v, c]) => <div key={k as string}><dd className="font-display text-3xl font-semibold tabular-nums tracking-tight" style={{ color: c as string }}>{(v as number).toLocaleString('en-US')}</dd><dt className="meta">{k} buildings</dt></div>)}
          </dl>
          <h2 className="mt-6 text-[0.9rem] font-semibold">GIS Layers</h2>
          <div className="mt-2"><Segmented label="GIS Layers" value={view} options={VIEWS} set={(v) => setUI({ view: v })} /></div>
          <h2 className="mt-6 text-[0.9rem] font-semibold">Layers</h2><LayerToggles className="mt-2" />
          <h2 className="mt-6 text-[0.9rem] font-semibold">Priority cells, by severely exposed structures</h2>
          <ol className="-mx-3 mt-1.5">
            {zones.map((z) => <li key={z.rank}><button type="button" aria-pressed={zone === z.rank} onClick={() => { setUI({ zone: zone === z.rank ? null : z.rank }); if (zone !== z.rank) flyTo(z.x, z.z); }} className={`grid min-h-11 w-full grid-cols-[1.4rem_1fr_auto] items-center gap-3 rounded-full px-3 text-left text-[0.875rem] transition-colors hover:bg-fill ${zone === z.rank ? 'bg-fill' : ''}`}>
              <b className="tabular-nums text-mist">{z.rank}</b><span className="h-1.5 rounded-full bg-fill"><i className="block h-full rounded-full bg-lost" style={{ width: `${(z.destroyed / max) * 100}%` }} /></span><span className="tabular-nums">{z.destroyed}<span className="text-dusk"> of {z.structures}</span></span></button></li>)}
          </ol>
          <p className="meta mt-4">Source: {SCENARIO.graded.sensor}. Not for operational use.</p>
        </>}
        </div>
      </aside>
      <Inspector className="pointer-events-auto absolute right-4 top-20 md:right-8" />
      <p className="meta absolute bottom-6 right-8 sheet hidden !rounded-full px-4 py-2 md:block">{ready ? 'Drag to orbit. Shift-drag to pan. Scroll to zoom. Select a building.' : 'Loading the city'}</p>
    </div>
  );
}
