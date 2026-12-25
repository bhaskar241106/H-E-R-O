import type { ReactNode } from 'react';
import { follow } from '../story/scroll';
import { setTheme, toggleLayer, useUI, type LayerKey } from '../state';

/** Two halves of an S that meet at one point on a level cut. Same proportions as the wordmark's capitals. */
export const Mark = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 296 256" className={className} fill="currentColor" aria-hidden><path d="M0 0H236L196.5 76H120.9L148 128H66.6ZM295.9 256H59.9L99.4 180H175L148 128H229.4Z" /></svg>
);
/** Mark and wordmark as one lockup, sized by its font size. */
export const Logo = ({ className = 'text-[1.4rem]' }: { className?: string }) => (
  <span className={`inline-flex items-center gap-[0.31em] font-semibold leading-none tracking-[-0.025em] ${className}`}><Mark className="h-[0.72em] w-auto" />TriNetra</span>
);

export function ThemeToggle({ className = '' }: { className?: string }) {
  const light = useUI((u) => u.theme === 'light');
  return (
    <button type="button" onClick={() => setTheme(light ? 'dark' : 'light')} aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'} title={light ? 'Dark theme' : 'Light theme'} className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-fill ${className}`}>
      <svg viewBox="0 0 20 20" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {light ? <path d="M16.6 11.9A7 7 0 0 1 8.1 3.4a7 7 0 1 0 8.5 8.5Z" /> : <><circle cx="10" cy="10" r="3.4" /><path d="M10 2v1.6M10 16.4V18M2 10h1.6M16.4 10H18M4.3 4.3l1.2 1.2M14.5 14.5l1.2 1.2M15.7 4.3l-1.2 1.2M5.5 14.5l-1.2 1.2" /></>}
      </svg>
    </button>
  );
}
export function Segmented<T extends string>({ label, value, options, set }: { label: string; value: T; options: readonly (readonly [T, string])[]; set: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col rounded-full bg-fill p-1">
      {options.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => set(k)} className={`min-h-10 rounded-full text-[0.875rem] font-medium transition-colors ${value === k ? 'bg-knob text-paper shadow-[0_1px_4px_rgb(0_0_0/0.16)]' : 'text-mist hover:text-paper'}`}>{l}</button>)}
    </div>
  );
}

export const Arrow = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></svg>
);

export function Go({ href, className = 'btn btn-line', children, arrow }: { href: string; className?: string; children: ReactNode; arrow?: boolean }) {
  return <a href={href} className={className} onClick={(e) => follow(e, href)}>{children}{arrow && <Arrow />}</a>;
}

export const LAYERS: { key: LayerKey; label: string; swatch: string }[] = [
  { key: 'buildings', label: 'Buildings', swatch: 'linear-gradient(90deg,#F39A43 50%,#F04B52 50%)' },
  { key: 'flood', label: 'Seismic hazard', swatch: 'var(--color-major)' },
  { key: 'roads', label: 'Roads', swatch: '#8fb0d4' },
  { key: 'zones', label: 'Priority cells', swatch: '#F04B52' },
  { key: 'routes', label: 'Routes', swatch: 'var(--color-cyan)' },
];
export function LayerToggles({ only, className = '' }: { only?: LayerKey[]; className?: string }) {
  const layers = useUI((u) => u.layers);
  return (
    <div role="group" aria-label="Map layers" className={`flex flex-wrap gap-2 ${className}`}>
      {LAYERS.filter((l) => !only || only.includes(l.key)).map((l) => (
        <button key={l.key} type="button" aria-pressed={layers[l.key]} onClick={() => toggleLayer(l.key)}
          className={`flex min-h-10 items-center gap-2 rounded-full px-4 text-[0.875rem] font-medium backdrop-blur-xl transition-colors ${layers[l.key] ? 'bg-chip text-paper' : 'bg-fill text-dusk hover:text-mist'}`}>
          <i className="h-2.5 w-2.5 rounded-full transition-opacity" style={{ background: l.swatch, opacity: layers[l.key] ? 1 : 0.25 }} />{l.label}
        </button>
      ))}
    </div>
  );
}
