import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { fx } from '../story/journey';
import { damp, smooth } from '../story/track';
import { getUI, useUI } from '../state';
import { HALF_DETAIL } from '../data/scenario';
import type { City, Dem, Ground } from '../data/load';
import { shared } from './geo';
import { filmT, orbit } from './Rig';

type P2 = [number, number];
/** Splits a path into short pieces so it follows the ground. */
function drape(p: P2[], dem: Dem, lift: number, step = 0.045) {
  const out: number[] = [];
  const at = (x: number, z: number) => [x, dem.at(x, z) + lift, z];
  for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i]; const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step)); for (let k = 0; k < n; k++) out.push(...at(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n), ...at(ax + ((bx - ax) * (k + 1)) / n, az + ((bz - az) * (k + 1)) / n)); }
  return out;
}
function fat(pos: number[], width: number, opts: { color?: string; colors?: number[]; dashed?: boolean } = {}) {
  const g = new LineSegmentsGeometry(); g.setPositions(pos); if (opts.colors) g.setColors(opts.colors);
  const m = new LineMaterial({ color: opts.colors ? 0xffffff : new THREE.Color(opts.color).getHex(), linewidth: width, vertexColors: !!opts.colors, transparent: true, depthWrite: false, toneMapped: false, dashed: !!opts.dashed, dashSize: 0.05, gapSize: 0.035 });
  const l = new LineSegments2(g, m); if (opts.dashed) l.computeLineDistances(); l.frustumCulled = false; const total = pos.length / 6;
  return { obj: l, tint: (c: string) => { m.color.set(c); }, set: (o: number, k = 1) => { m.opacity = o; l.visible = o > 0.01; g.instanceCount = Math.max(1, Math.round(total * k)); } };
}

export function Response({ ground, city }: { ground: Ground; city: City }) {
  const { dem, layers } = ground; const { roads } = city;
  const vis = useRef({ roads: 1, zones: 1, routes: 1 });

  const base = useMemo(() => {
    let segs = 0; for (let i = 0; i < roads.count; i++) segs += roads.len[i] - 1;
    const p = new Float32Array(segs * 6), k = new Float32Array(segs * 2); let s = 0, o = 0;
    for (let i = 0; i < roads.count; i++) { for (let j = 1; j < roads.len[i]; j++) { for (const q of [s + j - 1, s + j]) { const x = roads.verts[2 * q] / 4000, z = roads.verts[2 * q + 1] / 4000; p[3 * o] = x; p[3 * o + 1] = dem.at(x, z) + 0.006; p[3 * o + 2] = z; k[o++] = roads.rank[i]; } } s += roads.len[i]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...shared, uO: { value: 0 } }, vertexShader: `attribute float aK; varying float vK, vD; void main(){ vK=aK; vec4 v=modelViewMatrix*vec4(position,1.0); vD=length(v.xyz); gl_Position=projectionMatrix*v; }`, fragmentShader: `uniform float uO, uHaze, uFog, uLight; varying float vK, vD; void main(){ float h=exp(-pow(vD*uHaze,1.6)); gl_FragColor=vec4(mix(vec3(0.46,0.62,0.80),vec3(0.40,0.45,0.53),uLight),uO*h*(vK>2.5?0.62:vK>1.5?0.42:0.2)*(1.0-uFog)); }` });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 7; return l;
  }, [roads, dem]);

  const damaged = useMemo(() => {
    const pos: number[] = [], col: number[] = []; const C = [null, new THREE.Color('#F2D35A'), new THREE.Color('#F39A43'), new THREE.Color('#F04B52')];
    for (const r of [...layers.damagedRoads].sort((a, b) => a.g - b.g)) { if (r.g < 2) continue; const d = drape(r.p, dem, 0.014); pos.push(...d); const c = C[r.g]!; for (let i = 0; i < d.length / 3; i++) col.push(c.r, c.g, c.b); }
    const f = fat(pos, 2.4, { colors: col }); f.obj.renderOrder = 9; return f;
  }, [layers, dem]);

  const routes = useMemo(() => {
    const r = layers.route; const cut = r.link.findIndex((p) => Math.hypot(p[0] - r.cutAt[0], p[1] - r.cutAt[1]) < 0.002); const i = cut < 0 ? r.link.length - 1 : cut;
    const a = fat(drape(r.link.slice(0, i + 1), dem, 0.03), 4, { color: '#F5F7FA' }), b = fat(drape(r.link.slice(i), dem, 0.03), 2.2, { color: '#8fa2b8', dashed: true }), c = fat(drape(r.open, dem, 0.03), 4, { color: '#38D5E8' });
    [a, b, c].forEach((f) => { f.obj.renderOrder = 12; }); return { a, b, c };
  }, [layers, dem]);

  // Each priority cell is a tinted 500 m tile with a slim column; height is the number of destroyed buildings.
  const zones = useMemo(() => {
    const z = layers.zones.filter((q) => q.destroyed > 0).slice(0, 26), max = z[0].destroyed, n = z.length; const g = new THREE.InstancedBufferGeometry(); const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); g.index = box.index; g.setAttribute('position', box.getAttribute('position')); g.setAttribute('normal', box.getAttribute('normal')); g.setAttribute('uv', box.getAttribute('uv'));
    const at = new Float32Array(n * 8), k = new Float32Array(n * 6);
    z.forEach((q, i) => { const y = dem.at(q.x, q.z), r = q.destroyed / max; at.set([q.x, y + 0.05, q.z, 0.001], i * 4); k.set([r, i, 0.485], i * 3); at.set([q.x, y, q.z, r * 1.25 + 0.05], (n + i) * 4); k.set([r, i, 0.085], (n + i) * 3); });
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 3)); g.instanceCount = n * 2;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...shared, uO: { value: 0 }, uUp: { value: 0 }, uSel: { value: -1 }, uFar: { value: 1 } },
      vertexShader: `attribute vec4 aI; attribute vec3 aK; uniform float uUp; varying vec2 vUv; varying float vY, vK, vS, vI, vT, vL; void main(){ vUv=uv; vY=position.y; vK=aK.x; vI=aK.y; vT=step(0.3,aK.z); vS=step(0.5,normal.y); vL=normal.x>0.5?1.0:normal.z>0.5?0.72:0.5; float up=smoothstep(0.0,1.0,uUp*2.0-aK.y*0.04); gl_Position=projectionMatrix*modelViewMatrix*vec4(aI.x+position.x*aK.z,aI.y+position.y*aI.w*up,aI.z+position.z*aK.z,1.0);} `,
      fragmentShader: `uniform float uO, uSel, uFar; varying vec2 vUv; varying float vY, vK, vS, vI, vT, vL; void main(){
        float sel=1.0-step(0.5,abs(vI-uSel)); vec3 c=mix(vec3(0.42,0.05,0.06),vec3(0.90,0.08,0.10),pow(vK,0.6)); float a;
        if(vT>0.5){ if(vS<0.5) discard; vec2 e=min(vUv,1.0-vUv)/max(fwidth(vUv),vec2(1e-5)); float line=1.0-smoothstep(0.7,1.9,min(e.x,e.y)); a=(0.10+0.34*vK)*uFar+line*(0.35+0.5*vK+sel); c=mix(c,vec3(1.0,0.72,0.72),line*(0.5+0.5*sel)); }
        else { c=vS>0.5?mix(c,vec3(1.0,0.72,0.70),0.55):c*vL*(0.45+0.75*vY); c=mix(c,vec3(1.0,0.6,0.6),sel*0.3); a=0.94*uFar; }
        gl_FragColor=vec4(c,a*uO);
      #include <colorspace_fragment>
      }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 11; return mesh;
  }, [layers, dem]);

  const aoi = useMemo(() => { const f = fat(drape(layers.aoi.filter((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < HALF_DETAIL - 0.1), dem, 0.03, 0.12), 1.2, { color: '#48A8FF', dashed: true }); f.obj.renderOrder = 7; return f; }, [layers, dem]);

  const light = useUI((u) => u.theme === 'light');
  useEffect(() => { routes.a.tint(light ? '#1d1d1f' : '#F5F7FA'); routes.b.tint(light ? '#6e6e73' : '#8fa2b8'); routes.c.tint(light ? '#0a7f9c' : '#38D5E8'); aoi.tint(light ? '#0071e3' : '#48A8FF'); }, [light, routes, aoi]);
  useFrame((_, dt) => {
    const ui = getUI(), t = filmT(), ex = ui.mode === 'explore', v = vis.current, fog = 1 - shared.uFog.value;
    v.roads = damp(v.roads, ui.layers.roads ? 1 : 0, 8, dt); v.zones = damp(v.zones, ui.layers.zones ? 1 : 0, 8, dt); v.routes = damp(v.routes, ui.layers.routes ? 1 : 0, 8, dt);
    const r = (ex ? 1 : fx.roads(t)) * v.roads * fog * (ex ? 1 : 1 - smooth(16.35, 16.6, t));
    (base.material as THREE.ShaderMaterial).uniforms.uO.value = r; base.visible = r > 0.01;
    damaged.set(r * 0.95 * (ex ? 1 : smooth(6.4, 7.0, t) * (1 - fx.stack(t))));
    const resp = ex ? 1 : fx.response(t), k = ex ? 1 : fx.route(t); const zm = zones.material as THREE.ShaderMaterial;
    zm.uniforms.uO.value = resp * v.zones; zm.uniforms.uUp.value = ex ? 1 : smooth(14.6, 15.5, t); zm.uniforms.uSel.value = ui.zone === null ? -1 : ui.zone - 1; zm.uniforms.uFar.value = ex ? smooth(1.5, 3.1, orbit.dist) : 1; zones.visible = zm.uniforms.uO.value > 0.01;
    routes.a.set(resp * v.routes, smooth(0, 0.55, k)); routes.b.set(resp * v.routes * smooth(0.55, 0.7, k) * 0.9); routes.c.set(resp * v.routes * smooth(0.02, 0.1, k), smooth(0.35, 1, k));
    aoi.set((ex ? 0.35 : smooth(3.75, 4.1, t) * (1 - smooth(5.0, 5.4, t)) * 0.8 + resp * 0.3) * fog);
  });
  return <><primitive object={base} /><primitive object={damaged.obj} /><primitive object={zones} /><primitive object={routes.a.obj} /><primitive object={routes.b.obj} /><primitive object={routes.c.obj} /><primitive object={aoi.obj} /></>;
}

const WIN = { x: 0.35, z: -0.55, w: 6 };
/** Height of pipeline layer i above the city when the stack is fully open. */
export const stackY = (i: number, k: number) => 0.35 + (0.35 + i * 1.22) * k;

/** The four processing stages as sheets lifted off the real terrain. */
export function Stack({ ground, city }: { ground: Ground; city: City }) {
  const group = useRef<THREE.Group>(null!); const frame = useRef<THREE.LineSegments>(null!);
  const mats = useMemo(() => [0, 1, 2, 3].map((i) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, defines: { MODE: i },
    uniforms: { uImg: { value: i < 2 ? ground.detail[1] : i === 2 ? city.stack[0] : city.stack[1] }, uFp: { value: city.stack[0] }, uO: { value: 0 }, uOn: { value: 0 }, uTime: shared.uTime, uSplit: { value: 0.5 }, uLight: shared.uLight, uHazeColor: shared.uHazeColor },
    vertexShader: `varying vec2 vUv; void main(){ vUv=vec2(uv.x,1.0-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uImg, uFp; uniform float uO, uOn, uTime, uSplit, uLight; uniform vec3 uHazeColor; varying vec2 vUv;
      vec2 ground(vec2 u) { return (vec2(${WIN.x}, ${WIN.z}) + (u - 0.5) * ${WIN.w.toFixed(1)}) / ${(HALF_DETAIL * 2).toFixed(3)} + 0.5; }
      void main() {
        vec3 c = mix(vec3(0.012, 0.022, 0.036), vec3(0.93, 0.94, 0.96), uLight); float a = mix(0.5, 0.72, uLight); float bright = mix(0.62, 0.92, uLight);
        vec2 e = min(vUv, 1.0 - vUv) / fwidth(vUv); float rim = 1.0 - smoothstep(0.8, 2.0, min(e.x, e.y));
        vec2 gr = abs(fract(vUv * 6.0 - 0.5) - 0.5) / fwidth(vUv * 6.0); float grid = 1.0 - smoothstep(0.0, 1.2, min(gr.x, gr.y));
        #if MODE == 0
          c = texture2D(uImg, ground(vUv)).rgb * bright; a = 0.92; c += grid * 0.13 * vec3(0.5, 0.8, 1.0);
          float s = fract(uTime * 0.12); c += uOn * smoothstep(0.02, 0.0, abs(vUv.y - s)) * 0.5 * vec3(0.3, 0.7, 1.0);
        #elif MODE == 1
          vec2 g = ground(vUv); vec3 sharp = texture2D(uImg, g).rgb; vec3 blur = vec3(0.0);
          for (int i = 0; i < 8; i++) { float k = float(i) * 0.7854; blur += textureLod(uImg, g + vec2(cos(k), sin(k)) * 0.0016, 2.0).rgb; }
          vec3 hazy = mix(blur / 8.0, vec3(0.55, 0.57, 0.60), 0.52);
          float side = step(uSplit, vUv.x); c = mix(hazy, sharp, side) * bright; a = 0.92;
          c += (1.0 - smoothstep(0.8, 2.2, abs(vUv.x - uSplit) / fwidth(vUv.x))) * 0.9;
        #elif MODE == 2
          vec4 f = texture2D(uImg, vUv); c = mix(c, f.rgb, f.a); a = mix(a, 1.0, f.a); c += grid * mix(0.02, -0.12, uLight);
        #else
          vec4 z = texture2D(uImg, vUv), f = texture2D(uFp, vUv); c = mix(c, mix(vec3(0.05, 0.08, 0.11), vec3(0.66, 0.69, 0.73), uLight), f.a * 0.8); c = mix(c, z.rgb, z.a); a = max(a, z.a + 0.15);
        #endif
        float on = mix(0.24, 1.0, uOn);
        c = mix(c * on + rim * mix(0.16, 0.95, uOn) * vec3(0.42, 0.74, 1.0), mix(mix(uHazeColor, c, mix(0.45, 1.0, uOn)), vec3(0.0, 0.17, 0.78), rim * mix(0.3, 0.9, uOn)), uLight); a = max(a * mix(0.42, 1.0, uOn), rim * 0.9);
        gl_FragColor = vec4(c, a * uO);
        #include <colorspace_fragment>
      }`,
  })), [ground, city]);
  const posts = useMemo(() => { const p: number[] = []; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(x * 3, 0, z * 3, x * 3, 1, z * 3); return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }, []);
  const square = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-3, 0, -3, 3, 0, -3, 3, 0, -3, 3, 0, 3, 3, 0, 3, -3, 0, 3, -3, 0, 3, -3, 0, -3], 3)), []);
  const lm = useMemo(() => [new THREE.LineBasicMaterial({ color: '#48A8FF', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), new THREE.LineBasicMaterial({ color: '#bfe2ff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })] as const, []);
  const light = useUI((u) => u.theme === 'light');
  useEffect(() => { lm[0].color.set(light ? '#0071e3' : '#48A8FF'); lm[1].color.set(light ? '#0071e3' : '#bfe2ff'); }, [light, lm]);
  const sheets = useRef<(THREE.Mesh | null)[]>([]); const post = useRef<THREE.LineSegments>(null!);
  useFrame(({ clock }) => {
    const t = filmT(), k = getUI().mode === 'explore' ? 0 : fx.stack(t); group.current.visible = k > 0.005; if (!group.current.visible) return;
    const s = fx.stage(t);
    mats.forEach((m, i) => { const y = stackY(i, k); sheets.current[i]!.position.y = y; m.uniforms.uO.value = smooth(0.05, 0.6, k); m.uniforms.uOn.value = Math.max(0, 1 - Math.abs(s - i) * 1.15) * smooth(0.6, 1, k); });
    mats[1].uniforms.uSplit.value = 0.5 + Math.sin(clock.elapsedTime * 0.45) * 0.3 * (getUI().reduced || getUI().paused ? 0 : 1);
    lm[0].opacity = 0.35 * k; lm[1].opacity = 0.9 * k; post.current.scale.y = stackY(3, k); frame.current.position.y = stackY(s, k) + 0.012;
  });
  return (
    <group ref={group} position={[WIN.x, 0, WIN.z]}>
      {mats.map((m, i) => <mesh key={i} ref={(r) => { sheets.current[i] = r; }} material={m} rotation-x={-Math.PI / 2} renderOrder={20 + i}><planeGeometry args={[WIN.w, WIN.w]} /></mesh>)}
      <lineSegments ref={post} geometry={posts} material={lm[0]} renderOrder={25} />
      <lineSegments ref={frame} geometry={square} material={lm[1]} renderOrder={26} />
    </group>
  );
}
