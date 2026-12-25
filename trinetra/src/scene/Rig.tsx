import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EARTH_R, cam, chapterAt, fx, stillAt } from '../story/journey';
import { clamp, damp, lerp, smooth } from '../story/track';
import { getUI, rt, setUI } from '../state';
import { dirFrom, EARTH_CENTER, shared } from './geo';
import type { Dem } from '../data/load';

/** Free camera used by the Command Centre. */
export const orbit = { x: 0.35, z: -0.5, dist: 9, az: -30, el: 46, tx: 0.35, tz: -0.5, tdist: 5.9, taz: -18, tel: 42 };
export function flyTo(x: number, z: number, dist = 3.3) {
  orbit.tx = x; orbit.tz = z; orbit.tdist = dist; orbit.tel = 38;
}
/** Fixed film time used for lighting and layers while exploring. */
export const EXPLORE_T = 15.6;
export const filmT = () => (getUI().mode === 'explore' ? EXPLORE_T : rt.t);

const NIGHT = new THREE.Color('#070B12'), DAY = new THREE.Color('#F5F5F7');
export function Rig({ dem }: { dem: Dem | null }) {
  const { camera, gl, size } = useThree();
  const demRef = useRef(dem);
  demRef.current = dem;
  const v = useMemo(() => ({ dir: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), p: new THREE.Vector3(), a: new THREE.Vector3(), m: new THREE.Matrix4() }), []);
  const ptr = useRef({ x: 0, y: 0 }), tinted = useRef(false);

  useEffect(() => {
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { rt.pointer.x = (e.clientX / innerWidth) * 2 - 1; rt.pointer.y = (e.clientY / innerHeight) * 2 - 1; } };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);

  // Drag turns the globe in space and orbits the ground in the Command Centre. A touch drag in the film stays a scroll.
  useEffect(() => {
    const el = gl.domElement;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0, lastT = 0;
    const down = (e: PointerEvent) => {
      const explore = getUI().mode === 'explore';
      if (!explore && (rt.t > 1.4 || e.pointerType !== 'mouse')) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture(e.pointerId); rt.dragging = true; rt.spinVel = 0; lastT = e.timeStamp;
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (getUI().mode === 'film') {
        const d = dx * 0.0042; rt.spin += d; rt.spinVel = lerp(rt.spinVel, d / Math.max(0.008, (e.timeStamp - lastT) / 1000), 0.4); lastT = e.timeStamp; return;
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) orbit.tdist = clamp((orbit.tdist * pinch) / d, 0.5, 26); pinch = d; return;
      }
      if (e.buttons === 2 || e.shiftKey) {
        const k = orbit.tdist / innerHeight, c = Math.cos((orbit.taz * Math.PI) / 180), s = Math.sin((orbit.taz * Math.PI) / 180);
        orbit.tx = clamp(orbit.tx - (dx * c + dy * s) * k, -7, 7); orbit.tz = clamp(orbit.tz - (-dx * s + dy * c) * k, -7, 7);
      } else { orbit.taz -= dx * 0.22; orbit.tel = clamp(orbit.tel + dy * 0.16, 9, 88); }
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) rt.dragging = false; };
    const wheel = (e: WheelEvent) => { if (getUI().mode !== 'explore') return; e.preventDefault(); orbit.tdist = clamp(orbit.tdist * Math.exp(e.deltaY * 0.0012), 0.5, 26); };
    const menu = (e: Event) => { if (getUI().mode === 'explore') e.preventDefault(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('contextmenu', menu);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); el.removeEventListener('contextmenu', menu); };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const ui = getUI();
    const time = state.clock.elapsedTime;
    const live = !ui.paused && !ui.reduced;
    if (ui.reduced) rt.t = stillAt(rt.tRaw);
    else rt.t = damp(rt.t, rt.tRaw, 7, dt);
    const ch = chapterAt(rt.tRaw);
    if (ch !== ui.chapter) setUI({ chapter: ch, picked: ui.mode === 'film' ? null : ui.picked });

    if (!rt.dragging) { rt.spinVel = damp(rt.spinVel, live ? 0.011 : 0, 1.6, dt); rt.spin += rt.spinVel * dt; }
    ptr.current.x = damp(ptr.current.x, live ? rt.pointer.x : 0, 3, dt);
    ptr.current.y = damp(ptr.current.y, live ? rt.pointer.y : 0, 3, dt);

    const t = rt.t;
    const portrait = size.width / size.height < 0.9;
    let dist: number, focus: number, az: number, el: number, x: number, y: number, z: number, fov: number, ox: number, oy: number;
    if (ui.mode === 'explore') {
      for (const [k, tk] of [['x', 'tx'], ['z', 'tz'], ['az', 'taz'], ['el', 'tel']] as const) orbit[k] = damp(orbit[k], orbit[tk], 6, dt);
      orbit.dist = Math.exp(damp(Math.log(orbit.dist), Math.log(orbit.tdist), 5, dt));
      ({ dist, az, el, x, z } = orbit); y = 0; focus = 1; fov = 38; ox = size.width > 900 ? 0.16 : 0; oy = size.width > 900 ? 0 : 0.24;
    } else {
      dist = cam.dist(t); focus = cam.focus(t); az = cam.az(t); el = cam.el(t); x = cam.x(t); y = cam.y(t); z = cam.z(t); fov = cam.fov(t); ox = cam.ox(t); oy = cam.oy(t);
      const field = fx.field(t);
      const overhead = smooth(84, 89, el);
      az += ptr.current.x * lerp(2.6, 5, field) * (1 - overhead) + (live ? Math.sin(time * 0.13) * 0.8 * (1 - overhead) : 0);
      el = clamp(el + ptr.current.y * 1.6 * (1 - overhead), 2.5, 90);
      if (portrait) {
        ox *= 0.12; oy = lerp(oy, t > 14.4 && t < 16.6 ? 0.46 : t > 5.6 && t < 7.9 ? 0.42 : 0.32, t < 17 ? 1 : 0); dist *= t < 2 ? 1.35 : lerp(1.7, 1, smooth(17.2, 17.8, t));
        if (t < 1.4) oy = lerp(-0.42, 0.3, smooth(0.2, 1.4, t));
      }
    }
    const g = focus > 0.99 && demRef.current ? demRef.current.at(x, z) : 0;
    dirFrom(az, el, v.dir);
    // Two targets, one view: Earth's centre in space, the ground once overhead.
    v.p.copy(EARTH_CENTER).addScaledVector(v.dir, EARTH_R + 0.35 + dist);
    v.a.set(x, y + g, z).addScaledVector(v.dir, dist);
    v.p.lerp(v.a, focus);
    const ar = (az * Math.PI) / 180;
    v.r.set(Math.cos(ar), 0, -Math.sin(ar));
    v.u.crossVectors(v.dir, v.r);
    v.m.makeBasis(v.r, v.u, v.dir);
    camera.position.copy(v.p);
    camera.quaternion.setFromRotationMatrix(v.m);

    const c = camera as THREE.PerspectiveCamera;
    c.fov = fov;
    c.near = Math.max(0.0008, dist * (dist > 200 ? 0.03 : 0.02));
    c.far = dist > 40 ? dist * 2 + 15000 : dist < 1 ? 60 : 1200;
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] -= ox;
    c.projectionMatrix.elements[9] -= oy;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld();

    rt.altitudeKm = v.p.distanceTo(EARTH_CENTER) - EARTH_R - 0.35;
    const T = ui.mode === 'explore' ? EXPLORE_T : t;
    shared.uTime.value = live ? time : shared.uTime.value;
    const want = ui.theme === 'light' ? 1 : 0, L = Math.abs(want - shared.uLight.value) < 0.004 || ui.reduced ? want : damp(shared.uLight.value, want, 7, dt);
    if (L !== shared.uLight.value || !tinted.current) { shared.uLight.value = L; tinted.current = true; gl.setClearColor(shared.uHazeColor.value.lerpColors(NIGHT, DAY, L)); }
    dirFrom(lerp(fx.sunAz(T), fx.sunAzLight(T), L), lerp(fx.sunEl(T), fx.sunElLight(T), L), shared.uSun.value);
    shared.uGrade.value = ui.mode === 'explore' ? damp(shared.uGrade.value, ui.view === 'analysis' ? 1 : 0, 5, dt) : fx.grade(t);
    shared.uFog.value = ui.mode === 'explore' ? 0 : fx.fog(t);
    // Clear from above, denser as the view tilts to the horizon.
    shared.uHaze.value = lerp(0.0035, 0.034, shared.uGrade.value) * clamp(14 / Math.max(dist, 6), 0.0, 1.4) * (1 - smooth(30, 120, dist));
    gl.getDrawingBufferSize(shared.uRes.value);
    rt.vw = size.width; rt.vh = size.height;
  }, -10);
  return null;
}
