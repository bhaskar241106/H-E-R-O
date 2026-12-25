import { GRADES, SCENARIO } from '../data/scenario';
import { setUI, useUI } from '../state';

const TYPES = ['Not recorded', 'Residential', 'Hotel', 'Cemetery', 'Place of worship', 'School or university', 'Commercial / Industrial', 'Hospital or care'];
export function Inspector({ className = '' }: { className?: string }) {
  const p = useUI((u) => u.picked); if (!p) return null;
  const schematic = p.flags & 1, measured = p.flags & 2, g = GRADES[p.grade];
  const rows: [string, string][] = [
    ['Building ID', schematic ? `GIS point ${p.id}` : `OSM way ${p.id}`],
    ['Position', `${p.lat.toFixed(5)}° N, ${p.lon.toFixed(5)}° E`],
    ['Use', p.grade ? TYPES[p.type] : 'Not recorded'],
    ['Model basis', 'GIS Seismic Exposure (DEM + ShakeMap)'],
    ['Assessment', p.grade ? `${SCENARIO.name}, ${SCENARIO.eventDate}` : 'Outside peak hazard band'],
    ['Evidence', p.grade ? `${SCENARIO.graded.sensor}, ${SCENARIO.graded.when}` : 'Baseline footprint'],
    ['Ground truth', p.grade ? 'GIS-modelled exposure, not field-checked' : 'None'],
    ['Height', schematic ? 'Schematic block, footprint missing' : measured ? `${p.height.toFixed(1)} m, from mapped floors` : `${p.height.toFixed(1)} m, estimated for display`],
  ];
  return (
    <aside aria-label="Building record" aria-live="polite" className={`sheet w-[min(21.5rem,calc(100vw-2.5rem))] p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-lg font-semibold"><i className="h-3 w-3 rounded-full" style={{ background: g.color }} />{g.label}</h3>
        <button type="button" onClick={() => setUI({ picked: null })} aria-label="Close record" className="-mr-2 -mt-2 grid h-10 w-10 place-items-center rounded-full text-mist hover:bg-fill hover:text-paper"><svg viewBox="0 0 16 16" className="h-4 w-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden><path d="m3.5 3.5 9 9m0-9-9 9" /></svg></button>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[0.8125rem] leading-snug">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-dusk">{k}</dt><dd className="text-right tabular-nums text-soft">{v}</dd></div>)}
      </dl>
    </aside>
  );
}
