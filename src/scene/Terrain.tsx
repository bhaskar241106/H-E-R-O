import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { fx } from '../story/journey';
import { damp, smooth } from '../story/track';
import { getUI, rt } from '../state';
import { HALF_DETAIL, VERTICAL_EXAGGERATION as VE } from '../data/scenario';
import type { Dem, Ground } from '../data/load';
import { FOG_GLSL, shared } from './geo';
import { filmT } from './Rig';

function gridGeometry(dem: Dem, seg: number) {
  const n = seg + 1, p = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = new Uint32Array(seg * seg * 6), H = dem.half;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = (i / seg) * 2 * H - H, z = (j / seg) * 2 * H - H; const rim = i === 0 || j === 0 || i === seg || j === seg;
    p[3 * k] = x; p[3 * k + 1] = dem.at(x, z) - (x * x + z * z) / 12742 - (rim ? 0.08 : 0); p[3 * k + 2] = z; uv[2 * k] = i / seg; uv[2 * k + 1] = j / seg;
  }
  let o = 0;
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
}

const frag = /* glsl */ `
  uniform sampler2D uBefore, uAfter, uDem, uFloodTex; uniform vec3 uSun; uniform vec2 uRes;
  uniform float uWipe, uGrade, uTexel, uCell, uFlood, uFloodO, uScan, uTime, uAlpha, uDim; varying vec2 vUv; varying vec3 vP; varying float vD;
  ${FOG_GLSL}
  float H(vec2 uv) { return texture2D(uDem, uv).r; }
  void main() {
    #ifdef WIDE
      if (abs(vP.x) < ${(HALF_DETAIL - 0.1).toFixed(3)} && abs(vP.z) < ${(HALF_DETAIL - 0.1).toFixed(3)}) discard;
    #endif
    float nx = gl_FragCoord.x / uRes.x * 2.0 - 1.0;
    vec3 c = nx < uWipe ? texture2D(uBefore, vUv).rgb : texture2D(uAfter, vUv).rgb;
    float h = H(vUv);
    vec3 n = normalize(vec3(-(H(vUv + vec2(uTexel, 0.0)) - H(vUv - vec2(uTexel, 0.0))) * ${VE.toFixed(1)} / (2.0 * uCell), 1.0, -(H(vUv + vec2(0.0, uTexel)) - H(vUv - vec2(0.0, uTexel))) * ${VE.toFixed(1)} / (2.0 * uCell)));
    float land = smoothstep(0.0, 1.2, h);
    float relief = dot(n, normalize(vec3(0.62, 0.55, 0.56)));
    vec3 natural = c * mix(1.0, 0.62 + 0.72 * relief, 0.4 * land);

    // Analytical grade: imagery recedes to slate so the damage colours carry the frame.
    float l = dot(c, vec3(0.3, 0.55, 0.15));
    float shade = clamp(relief * 1.9 - 0.32, 0.0, 1.5);
    vec3 dark = mix(vec3(0.0045, 0.0125, 0.026) + c * 0.018, (vec3(0.018, 0.027, 0.040) + vec3(0.13, 0.165, 0.205) * l) * (0.35 + 0.75 * shade), land);
    float cl = h / 25.0; float cw = fwidth(cl);
    float contour = (1.0 - smoothstep(0.0, 1.4, abs(fract(cl - 0.5) - 0.5) / max(cw, 1e-4))) * (1.0 - smoothstep(0.25, 0.6, cw)) * land;
    dark += contour * vec3(0.028, 0.052, 0.078);
    // The same grade as a pale map for the light theme.
    vec3 pale = mix(vec3(0.44, 0.63, 0.80) + c * 0.05, vec3(0.70, 0.71, 0.73) * (0.62 + 0.5 * shade) + (l - 0.2) * 0.14, land) - contour * vec3(0.10, 0.09, 0.07);
    vec3 col = mix(natural, mix(dark, pale, uLight), uGrade);

    #ifndef WIDE
      float f = texture2D(uFloodTex, vUv).r;
      if (f > 0.02) {
        float order = clamp(length(vP.xz - vec2(1.0, -1.5)) / 7.8, 0.0, 1.0);
        float front = uFlood * 1.2;
        float on = 1.0 - smoothstep(front - 0.14, front, order);
        float fill = smoothstep(0.28, 0.65, f);
        float line = 1.0 - smoothstep(0.7, 1.9, abs(f - 0.45) / max(fwidth(f), 1e-4));
        float lead = smoothstep(front - 0.06, front - 0.005, order) * on;
        vec3 seismic = mix(vec3(0.45, 0.14, 0.04), vec3(0.86, 0.24, 0.10), 0.35 + 0.65 * f);
        float glow = (line * 0.55 + fill * lead * 0.75) * on * uFloodO;
        vec3 zone = mix(col, seismic, fill * on * 0.54 * uFloodO) + glow * vec3(1.0, 0.52, 0.18);
        vec3 zonePale = mix(mix(col, vec3(0.88, 0.30, 0.14), fill * on * 0.46 * uFloodO), vec3(0.82, 0.20, 0.08), min(glow * 1.2, 1.0));
        col = mix(zone, zonePale, uLight * uGrade);
      }
    #endif
    if (uScan > 0.0) {
      vec2 g = abs(fract(vP.xz - 0.5) - 0.5) / max(fwidth(vP.xz), vec2(1e-5));
      float grid = 1.0 - smoothstep(0.0, 1.2, min(g.x, g.y));
      float s = fract(uTime * 0.16) * 18.0 - 9.0; float dz = vP.z - s;
      float bandv = dz < 0.0 ? exp(dz * 1.4) : 0.0; float edge = 1.0 - smoothstep(0.0, 1.6, abs(dz) / max(fwidth(vP.z), 1e-5));
      col += uScan * (grid * (0.10 + 0.5 * bandv) + edge * 0.9) * vec3(0.35, 0.72, 1.0);
    }
    col = mix(col * mix(1.0, 0.22, uDim), mix(col, uHazeColor, 0.74 * uDim), uLight);
    col = applyHaze(col, vD);
    float a = uAlpha;
    #ifdef WIDE
      a *= 1.0 - smoothstep(0.24, 0.5, length(vUv - 0.5)); // round, so the tile never reads as a pasted square
    #endif
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

export function Terrain({ ground, seg }: { ground: Ground; seg: number }) {
  const group = useRef<THREE.Group>(null!);
  const wipe = useRef(1.1);
  const [detail, wide] = useMemo(() => {
    const make = (dem: Dem, maps: readonly [THREE.Texture, THREE.Texture], isWide: boolean) => new THREE.ShaderMaterial({
      toneMapped: false, transparent: isWide, defines: isWide ? { WIDE: 1 } : {},
      uniforms: {
        ...shared, uBefore: { value: maps[0] }, uAfter: { value: maps[1] }, uDem: { value: dem.tex }, uFloodTex: { value: ground.flood }, uTexel: { value: 1 / dem.n }, uCell: { value: (dem.half * 2000) / (dem.n - 1) },
        uWipe: { value: 1 }, uFlood: { value: 0 }, uFloodO: { value: 1 }, uScan: { value: 0 }, uAlpha: { value: 1 }, uDim: { value: 0 },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vP; varying float vD; void main(){ vUv=uv; vP=position; vec4 v=modelViewMatrix*vec4(position,1.0); vD=length(v.xyz); gl_Position=projectionMatrix*v; }`,
      fragmentShader: frag,
    });
    return [make(ground.dem, ground.detail, false), make(ground.demWide, ground.wide, true)];
  }, [ground]);
  const geos = useMemo(() => [gridGeometry(ground.dem, seg), gridGeometry(ground.demWide, 160)] as const, [ground, seg]);
  useFrame((_, dt) => {
    const ui = getUI(), t = filmT(), ex = ui.mode === 'explore';
    // The divider follows the scroll until the visitor takes hold of it.
    const target = ex ? (ui.view === 'before' ? 1.1 : -1.1) : rt.wipeUser ?? fx.wipe(t);
    wipe.current = rt.wipeUser !== null && !ex ? target : damp(wipe.current, target, ex ? 4 : 14, dt);
    rt.wipe = wipe.current;
    const a = ex ? 1 : fx.wide(t);
    for (const m of [detail, wide]) {
      m.uniforms.uWipe.value = wipe.current; m.uniforms.uScan.value = ex ? 0 : fx.scan(t); m.uniforms.uAlpha.value = a; m.uniforms.uDim.value = ex ? 0 : fx.stack(t);
    }
    detail.transparent = a < 0.999;
    detail.uniforms.uFlood.value = ex ? 1 : fx.flood(t);
    detail.uniforms.uFloodO.value = damp(detail.uniforms.uFloodO.value, ui.layers.flood ? (ex ? 1 : 1 - 0.75 * smooth(7.9, 8.4, t) * (1 - smooth(14, 14.4, t))) : 0, 7, dt);
    group.current.visible = a > 0.004 && shared.uFog.value < 0.985;
  });
  return (
    <group ref={group}>
      <mesh geometry={geos[1]} material={wide} renderOrder={5} />
      <mesh geometry={geos[0]} material={detail} renderOrder={6} />
    </group>
  );
}
