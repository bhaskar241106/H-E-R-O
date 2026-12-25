import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import proj from './utm';
import { fx } from '../story/journey';
import { damp, smooth } from '../story/track';
import { getUI, rt, setUI } from '../state';
import { VERTICAL_EXAGGERATION as VE } from '../data/scenario';
import type { BuildingSet, Dem } from '../data/load';
import { FOG_GLSL, shared } from './geo';
import { filmT } from './Rig';

/** All footprints in one draw call. ~14.8k structures, extruded on the CPU once. */
function build(b: BuildingSet, dem: Dem) {
  let V = 0, I = 0;
  for (let i = 0; i < b.count; i++) { V += b.nv[i] * 5; I += b.nv[i] * 6 + (b.nv[i] - 2) * 3; }
  const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), meta = new Float32Array(V * 3), idx = new Uint32Array(I), base = new Float32Array(b.count);
  let v = 0, q = 0; const pts: THREE.Vector2[] = [];
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, top: number, h: number, id: number) => {
    pos[3 * v] = x; pos[3 * v + 1] = y; pos[3 * v + 2] = z; nor[4 * v] = nx * 127; nor[4 * v + 1] = ny * 127; nor[4 * v + 2] = nz * 127; nor[4 * v + 3] = top; meta[3 * v] = h; meta[3 * v + 1] = b.grade[id]; meta[3 * v + 2] = id; return v++;
  };
  for (let i = 0; i < b.count; i++) {
    const n = b.nv[i], s = b.start[i]; let y = 1e9; pts.length = 0;
    for (let k = 0; k < n; k++) { const x = b.verts[2 * (s + k)] / 4000, z = b.verts[2 * (s + k) + 1] / 4000; pts.push(new THREE.Vector2(x, z)); y = Math.min(y, dem.at(x, z)); }
    base[i] = y; const h = (b.height[i] / 10000) * VE; const roof = v;
    for (const p of pts) put(p.x, y, p.y, 0, 1, 0, 1, h, i);
    const tris = THREE.ShapeUtils.triangulateShape(pts.slice(), []); // it drops a repeated end point from its input
    for (const t of tris) { const [a, c, d] = t; const cr = (pts[c].x - pts[a].x) * (pts[d].y - pts[a].y) - (pts[c].y - pts[a].y) * (pts[d].x - pts[a].x); if (cr < 0) idx.set([roof + a, roof + c, roof + d], q); else idx.set([roof + a, roof + d, roof + c], q); q += 3; }
    for (let k = 0; k < n; k++) {
      const a = pts[k], c = pts[(k + 1) % n]; const dx = c.x - a.x, dz = c.y - a.y, l = Math.hypot(dx, dz) || 1;
      // Rings are counter-clockwise seen from north-up, so (−dz, dx) points outward in x/z.
      const nx = -dz / l, nz = dx / l;
      const w = put(a.x, y - 0.012, a.y, nx, 0, nz, 0, h, i); put(c.x, y - 0.012, c.y, nx, 0, nz, 0, h, i); put(c.x, y, c.y, nx, 0, nz, 1, h, i); put(a.x, y, a.y, nx, 0, nz, 1, h, i);
      idx.set([w, w + 1, w + 2, w, w + 2, w + 3], q); q += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4)); g.setAttribute('aM', new THREE.BufferAttribute(meta, 3));
  g.setIndex(new THREE.BufferAttribute(idx.subarray(0, q), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 9); return { g, base };
}

export function Buildings({ set, dem }: { set: BuildingSet; dem: Dem }) {
  const ref = useRef<THREE.Mesh>(null!);
  const { gl, camera } = useThree();
  const { g, base } = useMemo(() => build(set, dem), [set, dem]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    toneMapped: false, transparent: true, side: THREE.DoubleSide,
    uniforms: { ...shared, uBuild: { value: 0 }, uPaint: { value: 0 }, uO: { value: 1 }, uSel: { value: -1 }, uHover: { value: -1 }, uDim: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aN; attribute vec3 aM; uniform float uBuild, uPaint; varying vec3 vN; varying float vTop, vG, vPaint, vId, vD, vUp;
      void main() {
        float r = distance(position.xz, vec2(0.45, -0.75));
        float grow = smoothstep(0.0, 1.0, (uBuild * 8.2 - r) / 1.6);
        vPaint = smoothstep(0.0, 1.0, (uPaint * 4.6 - r) / 0.7);
        vec3 p = position; float top = step(0.5, aN.w); p.y += top * aM.x * grow - (1.0 - grow) * 0.02;
        vN = aN.xyz / 127.0; vUp = step(0.5, vN.y); vTop = top; vG = aM.y; vId = aM.z;
        vec4 v = modelViewMatrix * vec4(p, 1.0); vD = length(v.xyz); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uO, uSel, uHover, uDim, uTime; varying vec3 vN; varying float vTop, vG, vPaint, vId, vD, vUp;
      ${FOG_GLSL}
      void main() {
        vec3 c = mix(vec3(0.070, 0.096, 0.130), vec3(0.90, 0.91, 0.93), uLight); float g = floor(vG + 0.5);
        vec3 d = g > 2.5 ? vec3(0.82, 0.055, 0.075) : g > 1.5 ? vec3(0.83, 0.285, 0.045) : g > 0.5 ? vec3(0.85, 0.62, 0.09) : c;
        c = mix(c, d, vPaint * step(0.5, g));
        float lam = max(dot(normalize(vN), normalize(vec3(0.62, 0.5, 0.56))), 0.0);
        float light = vUp > 0.5 ? 1.0 : mix(mix(0.20, 0.55, vTop) + 0.38 * lam, mix(0.42, 0.60, vTop) + 0.24 * lam, uLight);
        c *= light;
        c += step(2.5, g) * vPaint * vec3(0.09, 0.0, 0.004) * vTop;
        float sel = 1.0 - step(0.5, abs(vId - uSel)), hov = 1.0 - step(0.5, abs(vId - uHover));
        c = mix(c, mix(vec3(0.62, 0.86, 1.0), vec3(0.0, 0.17, 0.80), uLight) * (0.55 + 0.45 * light), max(sel, hov * 0.45));
        c = mix(c * mix(1.0, 0.16, uDim), mix(c, uHazeColor, 0.80 * uDim), uLight);
        gl_FragColor = vec4(applyHaze(c, vD), uO);
        #include <colorspace_fragment>
      }`,
  }), []);

  useEffect(() => {
    const el = gl.domElement; const ray = new THREE.Raycaster(), m = new THREE.Vector2(), o = new THREE.Vector3(), d = new THREE.Vector3(); let sx = 0, sy = 0, last = 0;
    const can = () => { const u = getUI(); const c = u.chapter; return u.layers.buildings && (u.mode === 'explore' || ((c === 3 || c === 6) && mat.uniforms.uBuild.value > 0.8)); };
    const hit = (e: PointerEvent) => {
      m.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(m, camera); o.copy(ray.ray.origin); d.copy(ray.ray.direction);
      let best = -1, bt = 1e9;
      for (let i = 0; i < set.count; i++) {
        const r = set.radius[i], h = (set.height[i] / 10000) * VE, lo = base[i] - 0.004; let t0 = 0, t1 = 1e9;
        for (const [oo, dd, a, b] of [[o.x, d.x, set.cx[i] - r * 0.8, set.cx[i] + r * 0.8], [o.y, d.y, lo, base[i] + h], [o.z, d.z, set.cz[i] - r * 0.8, set.cz[i] + r * 0.8]]) { const p = (a - oo) / dd, q = (b - oo) / dd; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) break; }
        if (t0 <= t1 && t0 < bt) { bt = t0; best = i; }
      }
      return best;
    };
    const down = (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; };
    const click = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6 || !can()) return; const i = hit(e); if (i < 0) return setUI({ picked: null });
      const [lon, lat] = proj(set.cx[i], set.cz[i]); setUI({ picked: { index: i, id: set.ids[i], grade: set.grade[i], type: set.type[i], flags: set.flags[i], height: set.height[i] / 10, lon, lat } });
    };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || rt.dragging || e.timeStamp - last < 60) return; last = e.timeStamp; const i = can() ? hit(e) : -1; mat.uniforms.uHover.value = i; el.style.cursor = i >= 0 ? 'pointer' : ''; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', click); el.addEventListener('pointermove', move);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', click); el.removeEventListener('pointermove', move); };
  }, [gl, camera, set, base, mat]);

  useFrame((_, dt) => {
    const ui = getUI(), t = filmT(), ex = ui.mode === 'explore', u = mat.uniforms;
    u.uBuild.value = ex ? 1 : fx.build(t); u.uPaint.value = ex ? 1 : smooth(6.15, 7.0, t);
    u.uO.value = damp(u.uO.value, ui.layers.buildings ? 1 : 0, 8, dt); u.uSel.value = ui.picked ? ui.picked.index : -1; u.uDim.value = ex ? 0 : fx.stack(t);
    ref.current.visible = u.uBuild.value > 0.01 && u.uO.value > 0.01 && shared.uFog.value < 0.985 && (ex || (t > 5.6 && t < 16.8));
  });
  return <mesh ref={ref} geometry={g} material={mat} renderOrder={8} frustumCulled={false} />;
}
