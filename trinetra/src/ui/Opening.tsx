import { useEffect, useState } from 'react';
import { getUI, useUI } from '../state';

const P = `${import.meta.env.BASE_URL}assets/landing/posters/`;
/** A still of the opening frame, shown until the live globe has been drawn on top of it. */
export function Opening() {
  const ready = useUI((u) => u.ready), start = useUI((u) => u.chapter === 0); const [gone, setGone] = useState(false);
  useEffect(() => { if (!ready) return; const id = setTimeout(() => setGone(true), 1400); return () => clearTimeout(id); }, [ready]);
  const [k] = useState(() => (getUI().theme === 'light' ? '-light' : ''));
  if (gone || !start) return null;
  return <picture aria-hidden><source media="(max-aspect-ratio: 9/10)" srcSet={`${P}overview-tall${k}.webp`} /><img src={`${P}overview${k}.webp`} alt="" className="fixed inset-0 z-0 h-full w-full object-cover" /></picture>;
}
