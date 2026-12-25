import { lazy, Suspense, useEffect } from 'react';
import type { NavRouteId } from './command-centre/navigation/routes';
import { FILM } from './story/journey';
import { lockScroll, refreshScroll, setMode, startScroll } from './story/scroll';
import { getUI, setUI, useUI } from './state';
import { Hud, Nav } from './ui/Chrome';
import { Fallback } from './ui/Fallback';
import { Opening } from './ui/Opening';
import { Problem } from './ui/Problem';
import { Guard } from './ui/Guard';
import { Story } from './ui/Story';

// Three.js and the full Ignite-TriNetra Command Centre load lazily.
const Stage = lazy(() => import('./scene/Stage'));
const CommandCentre = lazy(() => import('./command-centre/App'));

export default function App() {
  const mode = useUI((u) => u.mode), exploreRoute = useUI((u) => u.exploreRoute), gl = useUI((u) => u.webgl), ready = useUI((u) => u.ready), reduced = useUI((u) => u.reduced);
  const explore = mode === 'explore';
  useEffect(() => { const stop = startScroll(); if (getUI().mode === 'explore') lockScroll(true); return stop; }, [reduced]);
  // Losing WebGL mid-visit returns to film only if not actively in the Command Centre.
  useEffect(() => { if (!gl && getUI().mode !== 'explore') { lockScroll(false); } }, [gl]);
  // Refresh Lenis/ScrollTrigger bounds once #film becomes visible again after returning from Command Centre.
  useEffect(() => { if (!explore) refreshScroll(); }, [explore]);
  useEffect(() => {
    const f = () => {
      if (location.hash.startsWith('#command-centre/')) setMode('explore', location.hash.slice('#command-centre/'.length));
      else if (location.hash === '#command-centre') setMode('explore', 'overview');
      else setMode('film');
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return (
    <>
      <a href="#main" className="sr-only z-[60] rounded-full bg-paper px-5 py-3 font-medium text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      {gl && !explore && <Opening />}
      {!explore && (gl ? <Guard><Suspense fallback={null}><Stage /></Suspense></Guard> : <Fallback />)}
      <div inert={explore} className={`transition-opacity duration-300 ${explore ? 'hidden pointer-events-none invisible opacity-0' : 'pointer-events-none'}`}>
        <div className="pointer-events-auto"><Nav /></div>
        <main id="main" className="relative z-[6]">
          <div id="film" style={{ height: `${(FILM + 1) * 100}vh` }}><div className="stage sticky top-0 h-svh overflow-hidden"><Story /></div></div>
        </main>
        <Hud />
        <div className="pointer-events-auto relative z-[31]"><Problem /></div>
      </div>
      {explore && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-ink">
          <Suspense fallback={<div className="grid h-full w-full place-items-center bg-ink text-mist">Loading TriNetra Command Centre...</div>}>
            <CommandCentre initialRoute={(exploreRoute || 'overview') as NavRouteId} onBackToStory={() => setMode('film')} />
          </Suspense>
        </div>
      )}
      <div id="veil" aria-hidden className="pointer-events-none fixed inset-0 z-[38] bg-ink opacity-0" />
      {gl && !ready && !explore && <p role="status" className="meta fixed right-5 top-24 z-40 md:right-10">Loading Earth in 3D</p>}
    </>
  );
}
