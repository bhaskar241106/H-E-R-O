import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EARTH_R, fx } from '../story/journey';
import { lerp, smooth } from '../story/track';
import { getUI, rt } from '../state';
import type { Borders } from '../data/load';
import { IS_VIJAYAWADA, SITE } from '../data/scenario';
import { EARTH_CENTER, GLOBE_QUAT, ll, shared, siteBasis } from './geo';
import { filmT } from './Rig';

type Tex = THREE.Texture;
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

export function Globe({ maps, region }: { maps: readonly [Tex, Tex, Tex]; region: readonly [Tex, Tex, Borders] | null }) {
  const group = useRef<THREE.Group>(null!);
  const lines = useRef<THREE.Group>(null);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uDay: { value: maps[0] }, uNight: { value: maps[1] }, uCloud: { value: maps[2] }, uClear: { value: blank() }, uStorm: { value: blank() },
      uSunL: { value: new THREE.Vector3() }, uCamL: { value: new THREE.Vector3() }, uClouds: { value: 1 }, uRegion: { value: 0 }, uStormMix: { value: 0 },
      uRing: { value: 0 }, uRingKm: { value: 500 }, uSite: { value: siteBasis.U }, uE: { value: siteBasis.E }, uN: { value: siteBasis.N }, uRegOrigin: { value: new THREE.Vector2(IS_VIJAYAWADA ? SITE.lon - 6.0 : 16.645, IS_VIJAYAWADA ? SITE.lat + 6.0 : 38.765) }, uTime: shared.uTime, uFade: { value: 1 }, uDim: { value: 0 }, uLight: shared.uLight, uHazeColor: shared.uHazeColor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec2 vUv;
      void main() { vN = normalize(position); vUv = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDay, uNight, uCloud, uClear, uStorm; uniform vec3 uSunL, uCamL, uSite, uE, uN; uniform vec2 uRegOrigin;
      uniform float uClouds, uRegion, uStormMix, uRing, uRingKm, uTime, uFade, uDim, uLight; uniform vec3 uHazeColor; varying vec3 vN; varying vec2 vUv;
      void main() {
        vec3 n = normalize(vN);
        float ndl = dot(n, uSunL);
        vec3 view = normalize(uCamL - n);
        vec3 day = texture2D(uDay, vUv).rgb;
        float lat = degrees(asin(clamp(n.y, -1.0, 1.0))), lon = degrees(atan(-n.z, n.x));
        vec2 r = vec2((lon - uRegOrigin.x) / 12.0, (uRegOrigin.y - lat) / 12.0);
        vec2 e = min(r, 1.0 - r);
        float edge = smoothstep(0.0, 0.2, min(e.x, e.y));
        float storm = 0.0;
        if (edge > 0.0 && uRegion > 0.0) {
          day = mix(day, texture2D(uClear, r).rgb, edge * uRegion);
          vec3 s = texture2D(uStorm, r).rgb;
          storm = (1.0 - smoothstep(0.24, 0.49, length(r - vec2(0.5, 0.47)))) * uStormMix;
          day = mix(day, s * 0.92, storm);
        }
        float water = smoothstep(0.012, 0.05, day.b - day.r) * (1.0 - storm);
        day = day * 1.18 + water * vec3(0.004, 0.018, 0.046);
        float lit = smoothstep(-0.12, 0.55, ndl);
        vec3 h = normalize(uSunL + view);
        float spec = pow(max(dot(n, h), 0.0), 60.0) * water * 0.32;
        float cl = texture2D(uCloud, vUv + vec2(uTime * 0.00006, 0.0)).r;
        float shade = texture2D(uCloud, vUv + vec2(uTime * 0.00006 + 0.0022, 0.0009)).r;
        cl = smoothstep(0.06, 0.85, cl) * uClouds * (1.0 - storm);
        vec3 col = day * (1.0 - 0.42 * shade * uClouds * (1.0 - storm)) * (0.012 + 1.12 * lit) + spec * vec3(1.0, 0.86, 0.68) * lit;
        col = mix(col, vec3(0.92, 0.95, 1.0) * (0.015 + 0.98 * lit), cl * 0.92);
        float dusk = smoothstep(-0.16, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.32, ndl));
        col *= mix(vec3(1.0), vec3(1.25, 0.82, 0.62), dusk * 0.55);
        float nightMask = 1.0 - smoothstep(-0.2, 0.06, ndl);
        float city = max(texture2D(uNight, vUv).r - 0.05, 0.0) * 1.06; // drops sensor block noise over dark ground
        col += nightMask * (1.0 - cl * 0.8) * (city * vec3(1.0, 0.66, 0.32) * 1.35 + day * vec3(0.010, 0.016, 0.034));
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.2);
        col += rim * vec3(0.16, 0.42, 0.95) * smoothstep(-0.3, 0.45, ndl) * 0.95;

        float km = length(n - uSite) * 6371.0;
        if (uRing > 0.0) {
          float px = max(fwidth(km), 1e-4);
          float a = atan(dot(n, uE), dot(n, uN)) / 6.2831853;
          float ring = 1.0 - smoothstep(0.7, 1.7, abs(km - uRingKm) / px);
          float inner = (1.0 - smoothstep(0.7, 1.7, abs(km - uRingKm * 0.5) / px)) * 0.4;
          float p = fract(uTime * 0.22);
          float pulse = (1.0 - smoothstep(0.7, 2.6, abs(km - uRingKm * p) / px)) * (1.0 - p) * 0.7;
          float sweep = km < uRingKm ? pow(1.0 - fract(uTime * 0.14 - a), 7.0) * 0.34 : 0.0;
          float tick = (km > uRingKm && km < uRingKm * 1.07 && abs(fract(a * 4.0 + 0.5) - 0.5) < 0.0035 * 4.0) ? 0.9 : 0.0;
          col += uRing * (ring * 0.9 + inner + pulse + sweep + tick) * vec3(0.28, 0.66, 1.0);
        }
        col = mix(col * mix(1.0, 0.1, uDim), mix(col, uHazeColor, 0.92 * uDim), uLight);
        gl_FragColor = vec4(col, uFade);
        #include <colorspace_fragment>
      }`,
  }), [maps]);

  const air = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
    uniforms: { uLight: shared.uLight, uSun: shared.uSun, uC: { value: EARTH_CENTER }, uGain: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uC; uniform float uGain, uLight; varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), ro = cameraPosition - uC;
        float tca = -dot(ro, rd);
        vec3 p = tca > 0.0 ? ro + rd * tca : ro;
        float h = max(length(p) - 6371.0, 0.0);
        float d = exp(-h / 62.0) * 0.85 + exp(-h / 190.0) * 0.2;
        d *= 1.0 - smoothstep(300.0, 620.0, h);
        float s = dot(normalize(p), uSun);
        float lit = smoothstep(-0.34, 0.42, s);
        vec3 c = mix(vec3(0.9, 0.42, 0.2), vec3(0.2, 0.52, 1.0), smoothstep(-0.16, 0.2, s));
        gl_FragColor = vec4(c * d * lit * uGain, 1.0);
        #include <colorspace_fragment>
        // Adds light to a dark sky; tints a pale one.
        float a = clamp(d * lit * uGain * 0.8, 0.0, 0.85);
        gl_FragColor = mix(vec4(gl_FragColor.rgb, 0.0), vec4(vec3(0.42, 0.66, 0.98) * a, a), uLight);
      }`,
  }), []);

  const borderObjs = useMemo(() => {
    if (!region) return null;
    const make = (ls: [number, number][][], color: string) => {
      const p: number[] = []; const a = new THREE.Vector3(), b = new THREE.Vector3();
      for (const l of ls) for (let i = 1; i < l.length; i++) { ll(l[i - 1][1], l[i - 1][0], a).multiplyScalar(EARTH_R + 3); ll(l[i][1], l[i][0], b).multiplyScalar(EARTH_R + 3); p.push(...a.toArray(), ...b.toArray()); }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); o.renderOrder = 2; return o;
    };
    return [make(region[2].borders, '#9fc6ec'), make(region[2].libya, '#7cc4ff')];
  }, [region]);

  useEffect(() => { if (region) { mat.uniforms.uClear.value = region[0]; mat.uniforms.uStorm.value = region[1]; } }, [region, mat]);

  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), axis: new THREE.Vector3(0, 1, 0), s: new THREE.Quaternion() }), []);
  useFrame(({ camera }) => {
    const t = filmT();
    const u = mat.uniforms;
    let spin = ((((rt.spin + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    spin *= t < 9 ? 1 - smooth(0.15, 1.5, t) : smooth(17.1, 17.8, t);
    group.current.quaternion.copy(GLOBE_QUAT).multiply(tmp.s.setFromAxisAngle(tmp.axis, spin));
    group.current.position.copy(EARTH_CENTER);
    tmp.q.copy(group.current.quaternion).invert();
    u.uSunL.value.copy(shared.uSun.value).applyQuaternion(tmp.q);
    u.uCamL.value.copy(camera.position).sub(EARTH_CENTER).divideScalar(EARTH_R).applyQuaternion(tmp.q);
    const has = region ? 1 : 0;
    u.uClouds.value = fx.clouds(t); u.uRegion.value = fx.region(t) * has; u.uStormMix.value = fx.storm(t) * has;
    u.uRing.value = fx.ring(t); u.uRingKm.value = Math.max(2, rt.altitudeKm * 0.105);
    u.uDim.value = shared.uGrade.value * (1 - smooth(40, 900, rt.altitudeKm));
    air.uniforms.uGain.value = lerp(1, 0.12, shared.uGrade.value * (1 - smooth(60, 600, rt.altitudeKm)));
    group.current.visible = getUI().mode === 'explore' ? true : fx.fog(t) < 0.98;
    if (borderObjs) {
      (borderObjs[0].material as THREE.LineBasicMaterial).opacity = fx.libya(t) * 0.22;
      (borderObjs[1].material as THREE.LineBasicMaterial).opacity = fx.libya(t) * 0.95;
      if (lines.current) lines.current.visible = fx.libya(t) > 0.01;
    }
  });

  return (
    <group ref={group}>
      <mesh material={mat} renderOrder={0}><sphereGeometry args={[EARTH_R, 384, 192]} /></mesh>
      <mesh material={air} renderOrder={1}><sphereGeometry args={[EARTH_R + 640, 96, 64]} /></mesh>
      {borderObjs && <group ref={lines}><primitive object={borderObjs[0]} /><primitive object={borderObjs[1]} /></group>}
    </group>
  );
}
