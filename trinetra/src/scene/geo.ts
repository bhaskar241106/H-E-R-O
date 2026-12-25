import * as THREE from 'three';
import { EARTH_R } from '../story/journey';
import { SITE } from '../data/scenario';
import { getUI } from '../state';

const D = Math.PI / 180;
/** Globe-local unit vector for a lat/lon, y = north pole. */
export function ll(lat: number, lon: number, out = new THREE.Vector3()) {
  const p = lat * D, l = lon * D;
  return out.set(Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l));
}
const U = ll(SITE.lat, SITE.lon);
const E = new THREE.Vector3(-Math.sin(SITE.lon * D), 0, -Math.cos(SITE.lon * D));
const N = new THREE.Vector3().crossVectors(U, E);
export const siteBasis = { U, E, N };
/** The globe sits a little low so its facets never poke through the ground tiles. */
export const EARTH_CENTER = new THREE.Vector3(0, -EARTH_R - 0.35, 0);
/** Turns the globe so Derna is at the scene origin, up is +y and UTM grid north is -z. */
export const GLOBE_QUAT = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeRotationY(SITE.gridConvergenceDeg * D).multiply(new THREE.Matrix4().makeBasis(E, U, N.clone().negate()).transpose()),
);
export const geoToScene = (lat: number, lon: number, alt = 0, out = new THREE.Vector3()) =>
  ll(lat, lon, out).multiplyScalar(EARTH_R + alt).applyQuaternion(GLOBE_QUAT).add(EARTH_CENTER);
export const dirFrom = (azDeg: number, elDeg: number, out = new THREE.Vector3()) => {
  const a = azDeg * D, e = elDeg * D;
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
};
/** Shared by every ground-level shader: distance haze into the page background plus the dense field fog. */
export const FOG_GLSL = /* glsl */ `
  uniform float uHaze; uniform float uFog; uniform float uLight; uniform vec3 uHazeColor;
  vec3 applyHaze(vec3 c, float d) {
    float h = 1.0 - exp(-pow(d * uHaze, 1.6));
    float f = uFog * (1.0 - exp(-pow(d * 9.0, 1.4)));
    return mix(c, uHazeColor, clamp(max(h, max(f, smoothstep(0.75, 1.0, uFog))), 0.0, 1.0));
  }`;
export const shared = {
  uHaze: { value: 0.01 }, uFog: { value: 0 }, uHazeColor: { value: new THREE.Color('#070B12') },
  /** 0 dark theme, 1 light. Eased, so the scene changes with the page. */
  uLight: { value: getUI().theme === 'light' ? 1 : 0 },
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGrade: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
};
