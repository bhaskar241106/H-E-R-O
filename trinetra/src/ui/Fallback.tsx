import { useEffect, useRef } from 'react';
import { CHAPTERS, fx } from '../story/journey';
import { damp } from '../story/track';
import { rt, setUI, useUI } from '../state';

const ROOT = `${import.meta.env.BASE_URL}assets/landing/`;
/** No WebGL: stills of each scene, plus the real before/after pair with a working divider. */
export function Fallback() {
  const chapter = useUI((u) => u.chapter), k = useUI((u) => (u.theme === 'light' ? '-light' : '')); const after = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let id = 0; const f = () => { id = requestAnimationFrame(f); rt.t = rt.tRaw; rt.wipe = damp(rt.wipe, rt.wipeUser ?? fx.wipe(rt.t), 14, 1 / 60); let c = 0; CHAPTERS.forEach((k, i) => { if (rt.t >= k.from) c = i; }); setUI({ chapter: c }); if (after.current) after.current.style.clipPath = `inset(0 0 0 ${Math.max(0, ((rt.wipe + 1) / 2) * 100).toFixed(2)}%)`; };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div aria-hidden className="fixed inset-0 z-0 bg-ink">
      {CHAPTERS.map((c, i) => c.id === 'imagery'
        ? <div key={c.id} className="absolute inset-0 transition-opacity duration-700" style={{ opacity: i === chapter ? 1 : 0 }}><img src={ROOT + 'imagery/before-l3.webp'} alt="" className="absolute inset-0 h-full w-full object-cover" /><img ref={after} src={ROOT + 'imagery/after-l3.webp'} alt="" className="absolute inset-0 h-full w-full object-cover" /></div>
        : <img key={c.id} src={`${ROOT}posters/${c.id}${k}.webp`} alt="" loading={i ? 'lazy' : 'eager'} className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700" style={{ opacity: i === chapter ? 1 : 0 }} />)}
    </div>
  );
}
