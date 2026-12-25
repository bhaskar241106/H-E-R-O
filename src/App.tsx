import { lazy, Suspense, useEffect } from 'react';
import { FILM } from './story/journey';
import { lockScroll, setMode, startScroll } from './story/scroll';
import { getUI, setUI, useUI } from './state';
import { Hud, Nav } from './ui/Chrome';
import { Fallback } from './ui/Fallback';
import { Opening } from './ui/Opening';
import { Problem } from './ui/Problem';
import { Guard } from './ui/Guard';
import { Story } from './ui/Story';

// Three.js loads after the headline is on screen.
const Stage = lazy(() => import('./scene/Stage'));
const Explorer = lazy(() => import('./ui/Explorer'));

export default function App() {
  const mode = useUI((u) => u.mode), gl = useUI((u) => u.webgl), ready = useUI((u) => u.ready), reduced = useUI((u) => u.reduced); const explore = mode === 'explore' && gl;
  useEffect(() => { const stop = startScroll(); if (getUI().mode === 'explore' && getUI().webgl) lockScroll(true); return stop; }, [reduced]);
  // Losing WebGL mid-visit must hand the page back, wherever the visitor was.
  useEffect(() => { if (!gl) { lockScroll(false); if (getUI().mode === 'explore') setUI({ mode: 'film', picked: null }); } }, [gl]);
  useEffect(() => { const f = () => setMode(location.hash === '#command-centre' ? 'explore' : 'film'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return (
    <>
      <a href="#main" className="sr-only z-[60] rounded-full bg-paper px-5 py-3 font-medium text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      {gl && !explore && <Opening />}
      {gl ? <Guard><Suspense fallback={null}><Stage /></Suspense></Guard> : <Fallback />}
      <div inert={explore} className={`transition-opacity duration-300 ${explore ? 'pointer-events-none invisible opacity-0' : 'pointer-events-none'}`}>
        <div className="pointer-events-auto"><Nav /></div>
        <main id="main" className="relative z-[6]">
          <div id="film" style={{ height: `${(FILM + 1) * 100}vh` }}><div className="stage sticky top-0 h-svh overflow-hidden"><Story /></div></div>
        </main>
        <Hud />
        <div className="pointer-events-auto relative z-[31]"><Problem /></div>
      </div>
      {explore && <Suspense fallback={null}><Explorer /></Suspense>}
      <div id="veil" aria-hidden className="pointer-events-none fixed inset-0 z-[55] bg-ink opacity-0" />
      {gl && !ready && <p role="status" className="meta fixed right-5 top-24 z-40 md:right-10">Loading Earth in 3D</p>}
    </>
  );
}
