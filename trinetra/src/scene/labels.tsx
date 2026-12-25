import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { FIELD, fx } from '../story/journey';
import { band, smooth } from '../story/track';
import { getUI, rt, useUI } from '../state';
import type { Ground } from '../data/load';
import { IS_DHARAMSALA } from '../data/scenario';
import { geoToScene, shared } from './geo';
import { field, FINDINGS } from './Field';
import { filmT, orbit } from './Rig';
import { stackY } from './Response';

type Def = { id: string; text: string; sub?: string; kind: 'area' | 'pin' | 'tag' | 'find' | 'zone' | 'alert'; at: (v: THREE.Vector3, g: Ground | null) => THREE.Vector3; vis: (t: number, explore: boolean) => number; film?: boolean };
const geo = (lat: number, lon: number) => (v: THREE.Vector3) => geoToScene(lat, lon, 4, v);
const onGround = (x: number, z: number, lift = 0.05) => (v: THREE.Vector3, g: Ground | null) => v.set(x, (g?.dem.at(x, z) ?? 0) + lift, z);
const space = (t: number, ex: boolean) => (ex ? 0 : band(t, 1.6, 2.0, 2.85, 3.15));
const twin = (t: number, ex: boolean) => (ex ? 0.9 : band(t, 6.3, 6.7, 7.6, 7.85));
const map = (t: number, ex: boolean) => (ex ? (getUI().layers.routes ? 1 : 0) : fx.response(t) * smooth(14.9, 15.2, t) * (getUI().layers.routes ? 1 : 0));

const BASE: Def[] = IS_DHARAMSALA
  ? [
      { id: 'india', text: 'India', kind: 'area', at: geo(30.8, 77.5), vis: space },
      { id: 'hp', text: 'Himachal Pradesh', kind: 'area', at: geo(31.8, 77.2), vis: space },
      { id: 'jk', text: 'Jammu & Kashmir', kind: 'area', at: geo(33.5, 75.5), vis: space },
      { id: 'uk', text: 'Uttarakhand', kind: 'area', at: geo(30.1, 79.2), vis: space },
      { id: 'dharamsala', text: 'Dharamsala', kind: 'area', at: geo(32.02, 76.22), vis: (t, ex) => (ex ? 0 : band(t, 1.7, 2.1, 3.55, 3.8)) },
      { id: 'epi', text: 'Epicentre M 5.0', sub: '10 km depth · 17 km NNE', kind: 'alert', at: geo(32.3667, 76.3900), vis: (t, ex) => (ex ? 0 : band(t, 1.85, 2.2, 3.45, 3.7)) },
      { id: 'ridge', text: 'Dhauladhar Ridge', kind: 'area', at: onGround(1.1, -3.5), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'mcleod', text: 'McLeod Ganj', kind: 'area', at: onGround(-0.2, -2.1), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'fault', text: 'Fault Scarp Zone', sub: 'High slope & shaking', kind: 'alert', at: onGround(0.4, -0.9), vis: (t, ex) => (ex ? 1 : Math.max(band(t, 6.5, 6.9, 7.6, 7.85), band(t, 4.05, 4.35, 4.95, 5.25))) },
    ]
  : [
      { id: 'india', text: 'India', kind: 'area', at: geo(25.2, 90.0), vis: space },
      { id: 'assam', text: 'Assam', kind: 'area', at: geo(26.2, 92.8), vis: space },
      { id: 'meghalaya', text: 'Meghalaya', kind: 'area', at: geo(25.5, 91.3), vis: space },
      { id: 'arunachal', text: 'Arunachal Pradesh', kind: 'area', at: geo(27.8, 94.2), vis: space },
      { id: 'guwahati', text: 'Guwahati', kind: 'area', at: geo(25.92, 91.58), vis: (t, ex) => (ex ? 0 : band(t, 1.7, 2.1, 3.55, 3.8)) },
      { id: 'epi', text: 'Udalguri Epicentre M 5.5', sub: '29 km depth · MMI VI+', kind: 'alert', at: geo(26.7097, 92.2103), vis: (t, ex) => (ex ? 0 : band(t, 1.85, 2.2, 3.45, 3.7)) },
      { id: 'brahmaputra', text: 'Brahmaputra River', kind: 'area', at: onGround(-1.2, -3.1), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'nilachal', text: 'Nilachal Hills', kind: 'area', at: onGround(-3.2, -1.6), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'alluvial', text: 'Alluvial Hazard Zone', sub: 'Peak seismic exposure', kind: 'alert', at: onGround(1.7, -2.1), vis: (t, ex) => (ex ? 1 : Math.max(band(t, 6.5, 6.9, 7.6, 7.85), band(t, 4.05, 4.35, 4.95, 5.25))) },
    ];
const pins = (g: Ground): Def[] => {
  const r = g.layers.route;
  return [
    ...r.hospitals.map((h, i): Def => ({ id: 'h' + i, text: h.name, kind: 'pin', at: onGround(h.at[0], h.at[1], 0.06), vis: map })),
    { id: 'cut', text: 'Corridor disrupted', sub: 'High seismic hazard', kind: 'alert', at: onGround(r.cutAt[0], r.cutAt[1], 0.06), vis: (t, ex) => map(t, ex) * (ex ? 1 : smooth(15.05, 15.25, t)) },
    ...g.layers.zones.slice(0, 3).map((z): Def => ({ id: 'z' + z.rank, text: String(z.destroyed), sub: `Cell ${z.rank}`, kind: 'zone', at: onGround(z.x, z.z, (z.destroyed / g.layers.zones[0].destroyed) * 1.25 + 0.14), vis: (t, ex) => (getUI().layers.zones ? (ex ? (z.rank < 3 || orbit.dist < 4.5 ? 1 : 0) : z.rank > 2 ? 0 : fx.response(t) * smooth(15.0, 15.3, t)) : 0) })),
  ];
};
const stages: Def[] = ['Perception', 'Restoration', 'Recognition', 'Synthesis'].map((s, i) => ({ id: 's' + i, text: `0${i + 1}`, sub: s, kind: 'tag', at: (v) => v.set(3.35, stackY(i, fx.stack(filmT())), 2.45), vis: (t, ex) => (ex ? 0 : smooth(0.8, 1, fx.stack(t)) * (0.35 + 0.65 * Math.max(0, 1 - Math.abs(fx.stage(t) - i))))}));
const found: Def[] = FINDINGS.map((f, i) => ({ id: 'f' + f.id, text: f.text, kind: 'find', at: (v) => v.set(FIELD.x + f.x[0] / 1000, field.ground + (f.y[1] + 0.35) / 1000, FIELD.z + f.z / 1000), vis: (t, ex) => (ex ? 0 : band(t, 12.5 + i * 0.09, 12.8 + i * 0.09, 13.8, 14.0)) }));

let live: { def: Def; el: HTMLElement }[] = [];
const reg = (def: Def) => (el: HTMLElement | null) => { live = live.filter((l) => l.def.id !== def.id); if (el) live.push({ def, el }); };

export function LabelLayer({ ground }: { ground: Ground | null }) {
  const explore = useUI((u) => u.mode === 'explore');
  const defs = useMemo(() => [...BASE, ...stages, ...found, ...(ground ? pins(ground) : [])], [ground]);
  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 overflow-hidden ${explore ? 'z-20' : 'z-[5]'}`}>
      {defs.map((d) => (
        <div key={d.id} ref={reg(d)} className={`lbl lbl-${d.kind}`} style={{ opacity: 0 }}>
          <div className="lbl-b"><span className="lbl-t">{d.text}</span>{d.sub && <span className="lbl-s">{d.sub}</span>}</div>
        </div>
      ))}
    </div>
  );
}

export function LabelDriver({ ground }: { ground: Ground | null }) {
  const v = useMemo(() => new THREE.Vector3(), []), w = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const t = filmT(), ex = getUI().mode === 'explore'; camera.getWorldDirection(w);
    // Place names are white over photographs in either theme, and follow the theme over the drawn map.
    live[0]?.el.parentElement?.classList.toggle('over-photo', shared.uGrade.value < 0.5);
    for (const { def, el } of live) {
      let o = def.vis(t, ex);
      if (o > 0.01) {
        def.at(v, ground); const ahead = (v.x - camera.position.x) * w.x + (v.y - camera.position.y) * w.y + (v.z - camera.position.z) * w.z; if (ahead < 0) o = 0;
        v.project(camera); const x = (v.x * 0.5 + 0.5) * rt.vw, y = (-v.y * 0.5 + 0.5) * rt.vh; if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) o = 0;
        if (!ex && rt.vw < 768 && (y > rt.vh * (t > 14 ? 0.27 : t > 5.7 && t < 8 ? 0.36 : 0.52) || y < 96)) o = 0; // copy owns the lower part of a phone screen
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      }
      el.style.opacity = o.toFixed(3);
    }
  });
  return null;
}
