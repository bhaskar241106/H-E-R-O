import { useFrame, useLoader } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EARTH_R, fx } from '../story/journey';
import { smooth } from '../story/track';
import { getUI } from '../state';
import { MODELS } from '../data/load';
import { EARTH_CENTER, geoToScene, shared } from './geo';
import { filmT } from './Rig';

export const gltf = (l: GLTFLoader) => { l.setMeshoptDecoder(MeshoptDecoder); };

export function Stars({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null!);
  const [geo, mat] = useMemo(() => {
    const p = new Float32Array(count * 3), s = new Float32Array(count), c = new Float32Array(count * 3);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const band = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0.3, 0.5)); const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const inBand = i < count * 0.45; const a = rnd() * Math.PI * 2; const y = inBand ? (rnd() + rnd() + rnd() - 1.5) * 0.24 : rnd() * 2 - 1; const r = Math.sqrt(1 - y * y);
      v.set(Math.cos(a) * r, y, Math.sin(a) * r); if (inBand) v.applyQuaternion(band); v.toArray(p, i * 3);
      const m = Math.pow(rnd(), inBand ? 9 : 5); s[i] = 1.0 + m * 2.4; const b = 0.34 + 0.66 * m; const w = rnd();
      c[3 * i] = b * (0.82 + 0.18 * w); c[3 * i + 1] = b * 0.92; c[3 * i + 2] = b * (1.0 - 0.16 * w);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uO: { value: 1 }, uPx: { value: 1 } },
      // Drawn at the far plane, so stars are always behind the planet whatever the depth range is.
      vertexShader: `attribute float aS; attribute vec3 aC; varying vec3 vC; uniform float uPx; void main(){ vC=aC; vec4 v=viewMatrix*vec4(position*1000.0+cameraPosition,1.0); vec4 q=projectionMatrix*v; gl_Position=vec4(q.xy,q.w*0.99999,q.w); gl_PointSize=aS*uPx; }`,
      fragmentShader: `uniform float uO; varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vC*smoothstep(0.5,0.08,d)*uO,1.0); }`,
    });
    return [g, m] as const;
  }, [count]);
  useFrame(({ gl }) => { const o = getUI().mode === 'explore' ? 0 : Math.min(1, fx.stars(filmT())) * (1 - shared.uLight.value); mat.uniforms.uO.value = o; mat.uniforms.uPx.value = gl.getPixelRatio() * 1.15; ref.current.visible = o > 0.01; });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={-1} />;
}

/** Three thin orbits and one survey satellite. The camera passes the satellite on the way down. */
export function Orbits() {
  const group = useRef<THREE.Group>(null!);
  const sat = useRef<THREE.Group>(null!);
  const beam = useRef<THREE.Mesh>(null!);
  const model = useLoader(GLTFLoader, MODELS.satellite, gltf);
  const scene = useMemo(() => {
    const s = model.scene.clone(true); const b = new THREE.Box3().setFromObject(s); const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()).length();
    s.position.sub(c); const g = new THREE.Group(); g.add(s); g.scale.setScalar(1 / z); return g;
  }, [model]);
  const rings = useMemo(() => {
    const defs: [number, number, number, number][] = [[EARTH_R + 1350, 1.18, 0.35, 0.5], [EARTH_R + 1900, 0.62, -0.7, 0.26], [EARTH_R + 1000, 1.75, 1.2, 0.26]];
    return defs.map(([r, tilt, yaw, o]) => {
      const p = new Float32Array(361 * 3), k = new Float32Array(361); for (let i = 0; i <= 360; i++) { const a = (i / 360) * Math.PI * 2; p[3 * i] = Math.cos(a) * r; p[3 * i + 2] = Math.sin(a) * r; k[i] = i / 360; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uO: { value: o }, uTime: shared.uTime, uLight: shared.uLight, uPh: { value: yaw } }, vertexShader: `attribute float aK; varying float vK; void main(){ vK=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `, fragmentShader: `uniform float uO,uTime,uPh,uLight; varying float vK; void main(){ float tr=pow(fract(vK-uTime*0.006+uPh),5.0); gl_FragColor=vec4(mix(mix(vec3(0.28,0.5,0.75),vec3(0.75,0.92,1.0),tr),mix(vec3(0.42,0.52,0.66),vec3(0.0,0.44,0.89),tr),uLight),uO*(0.32+0.9*tr)); }` });
      const line = new THREE.Line(g, m); line.rotation.set(tilt, yaw, 0, 'YXZ'); line.userData.o = o; line.renderOrder = 3; return line;
    });
  }, []);
  const anchor = useMemo(() => geoToScene(26.5, 30.5, 1750), []);
  const site = useMemo(() => geoToScene(32.7575, 22.6395, 0), []);
  const beamMat = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uO: { value: 0 }, uTime: shared.uTime }, vertexShader: `varying float vY; void main(){ vY=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `, fragmentShader: `uniform float uO,uTime; varying float vY; void main(){ float s=smoothstep(0.96,1.0,fract(vY*5.0+uTime*0.5)); gl_FragColor=vec4(vec3(0.12,0.42,0.8)*(0.07+0.12*s)*uO*smoothstep(0.0,0.2,vY),1.0); }` }), []);
  const q = useMemo(() => { const d = site.clone().sub(anchor); return { len: d.length(), mid: anchor.clone().add(site).multiplyScalar(0.5), rot: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize().negate()) }; }, [anchor, site]);
  useFrame(({ clock }) => {
    const t = filmT(); const o = getUI().mode === 'explore' ? 0 : fx.orbits(t);
    rings.forEach((r) => { (r.material as THREE.ShaderMaterial).uniforms.uO.value = r.userData.o * o; });
    group.current.visible = t < 3.4 && getUI().mode === 'film';
    const live = getUI().paused || getUI().reduced ? 0 : clock.elapsedTime;
    sat.current.position.copy(anchor); sat.current.position.x += (1 - smooth(0, 2, t)) * -900; sat.current.position.y += (1 - smooth(0, 2, t)) * 500;
    sat.current.rotation.set(0.5 + Math.sin(live * 0.09) * 0.08, 0.7 + live * 0.02, 0.25);
    beamMat.uniforms.uO.value = smooth(1.35, 1.9, t) * (1 - smooth(2.5, 2.85, t));
    beam.current.visible = beamMat.uniforms.uO.value > 0.01;
  });
  return (
    <group ref={group}>
      <group position={EARTH_CENTER}>{rings.map((r, i) => <primitive key={i} object={r} />)}</group>
      <group ref={sat} scale={620}><primitive object={scene} /></group>
      <mesh ref={beam} position={q.mid} quaternion={q.rot} material={beamMat} renderOrder={4}><cylinderGeometry args={[6, 190, q.len, 40, 1, true]} /></mesh>
    </group>
  );
}
