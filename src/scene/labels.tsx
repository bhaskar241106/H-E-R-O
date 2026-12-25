import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { FIELD, fx } from '../story/journey';
import { band, smooth } from '../story/track';
import { getUI, rt, useUI } from '../state';
import type { Ground } from '../data/load';
import { IS_VIJAYAWADA } from '../data/scenario';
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

const BASE: Def[] = IS_VIJAYAWADA
  ? [
      { id: 'india', text: 'India', kind: 'area', at: geo(20.5, 78.5), vis: space },
      { id: 'ap', text: 'Andhra Pradesh', kind: 'area', at: geo(15.9, 79.7), vis: space },
      { id: 'tg', text: 'Telangana', kind: 'area', at: geo(18.1, 79.0), vis: space },
      { id: 'bob', text: 'Bay of Bengal', kind: 'area', at: geo(14.5, 84.5), vis: space },
      { id: 'vijayawada', text: 'Vijayawada', sub: '16.5180° N, 80.6350° E', kind: 'pin', at: geo(16.5180, 80.6350), vis: (t, ex) => (ex ? 0 : band(t, 1.7, 2.1, 3.55, 3.8)) },
      { id: 'budameru', text: 'Budameru Basin', kind: 'area', at: onGround(1.2, -3.2), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'krishna', text: 'Krishna River', kind: 'area', at: onGround(-1.5, 1.9), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'barrage', text: 'Prakasam Barrage', sub: 'High discharge', kind: 'alert', at: onGround(-3.1, 1.35), vis: (t, ex) => (ex ? 1 : Math.max(band(t, 6.5, 6.9, 7.6, 7.85), band(t, 4.05, 4.35, 4.95, 5.25))) },
    ]
  : [
      { id: 'libya', text: 'Libya', kind: 'area', at: geo(28.4, 18.4), vis: space },
      { id: 'egypt', text: 'Egypt', kind: 'area', at: geo(28, 29), vis: space },
      { id: 'greece', text: 'Greece', kind: 'area', at: geo(39.4, 22.2), vis: space },
      { id: 'med', text: 'Mediterranean Sea', kind: 'area', at: geo(33.6, 29.4), vis: space },
      { id: 'derna', text: 'Derna', sub: '32.7575° N, 22.6395° E', kind: 'pin', at: geo(32.7575, 22.6395), vis: (t, ex) => (ex ? 0 : band(t, 1.7, 2.1, 3.55, 3.8)) },
      { id: 'wadi', text: 'Wadi Derna', kind: 'area', at: onGround(-1.25, 1.7), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'harbour', text: 'Harbour', kind: 'area', at: onGround(1.62, -0.78), vis: (t, ex) => Math.max(twin(t, ex), ex ? 0 : band(t, 4.0, 4.3, 5.0, 5.3)) },
      { id: 'dam', text: 'Lower dam', sub: 'Destroyed', kind: 'alert', at: onGround(-0.75, 0.49), vis: (t, ex) => (ex ? 1 : Math.max(band(t, 6.5, 6.9, 7.6, 7.85), band(t, 4.05, 4.35, 4.95, 5.25))) },
    ];
const pins = (g: Ground): Def[] => {
  const r = g.layers.route;
  return [
    ...r.hospitals.map((h, i): Def => ({ id: 'h' + i, text: h.name, kind: 'pin', at: onGround(h.at[0], h.at[1], 0.06), vis: map })),
    { id: 'cut', text: 'Crossing destroyed', sub: 'Route stops here', kind: 'alert', at: onGround(r.cutAt[0], r.cutAt[1], 0.06), vis: (t, ex) => map(t, ex) * (ex ? 1 : smooth(15.05, 15.25, t)) },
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
