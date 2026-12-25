import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FIELD, fx } from '../story/journey';
import { smooth } from '../story/track';
import { getUI } from '../state';
import { MODELS, type Dem } from '../data/load';
import { shared } from './geo';
import { gltf } from './Space';
import { filmT } from './Rig';

/** Findings drawn on the illustrative building, in metres. */
export const FINDINGS = [
  { id: 'roof', text: 'Roof collapse', x: [-4.4, 4.5], y: [12.3, 16.2], z: 3.6 },
  { id: 'wall', text: 'Wall breached', x: [1.2, 5.4], y: [4.4, 8.6], z: 3.8 },
  { id: 'rubble', text: 'Rubble at access', x: [-8.8, -2.2], y: [0.05, 1.9], z: 5.2 },
] as const;
export const field = { ground: 0, scanY: 0 };
const FACE = 3.7;

/** Street-level set. A stock 3D model, not a structure in Derna; the page labels it as illustrative. */
export function Field({ dem }: { dem: Dem }) {
  const group = useRef<THREE.Group>(null!), drone = useRef<THREE.Group>(null!);
  const [b, d] = useLoader(GLTFLoader, [MODELS.building, MODELS.drone], gltf);
  const u = useMemo(() => ({ uVis: { value: 0 }, uScanY: { value: 0 }, uScanO: { value: 0 }, uBg: shared.uHazeColor, uLight: shared.uLight }), []);
  const ground = useMemo(() => dem.at(FIELD.x, FIELD.z), [dem]);
  field.ground = ground;

  useMemo(() => {
    const patch = (m: THREE.Material, scan: boolean) => {
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; uniform float uVis,uScanY,uScanO; uniform vec3 uBg;')
          .replace('#include <opaque_fragment>', `${scan ? `
            float dy = vLoc.y - uScanY; float ln = exp(-abs(dy) * 9.0); float tr = dy > 0.0 ? exp(-dy * 0.55) : 0.0;
            vec2 gg = abs(fract(vLoc.xy * 0.8 - 0.5) - 0.5) / max(fwidth(vLoc.xy * 0.8), vec2(1e-4)); float gl = 1.0 - smoothstep(0.0, 1.3, min(gg.x, gg.y));
            outgoingLight += uScanO * (ln * 1.1 + gl * tr * 0.42) * vec3(0.2, 0.62, 1.0);` : ''}
            outgoingLight = mix(uBg, outgoingLight, uVis);
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => (scan ? 'rq-scan' : 'rq-vis');
    };
    b.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const k = m.material as THREE.MeshStandardMaterial; k.roughness = 0.94; k.metalness = 0; k.envMapIntensity = 0.55; patch(k, true); m.frustumCulled = false; } });
    d.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { patch(m.material as THREE.Material, false); m.frustumCulled = false; } });
  }, [b, d, u]);

  const mixer = useMemo(() => { const m = new THREE.AnimationMixer(d.scene); if (d.animations[0]) m.clipAction(d.animations[0]).play(); return m; }, [d]);
  const droneScale = useMemo(() => { const s = new THREE.Box3().setFromObject(d.scene).getSize(new THREE.Vector3()); return 4.4 / Math.max(s.x, s.z); }, [d]);
  const mats = useMemo(() => ({
    floor: new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { ...u }, vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform float uVis, uLight; uniform vec3 uBg; varying vec2 vP; void main(){ float r=length(vP); vec2 g=abs(fract(vP/5.0-0.5)-0.5)/fwidth(vP/5.0); float ln=1.0-smoothstep(0.0,1.3,min(g.x,g.y)); vec2 q=max(abs(vP)-vec2(8.0,4.6),0.0); float ao=1.0-mix(0.86,0.62,uLight)*exp(-length(q)*0.42); float pool=exp(-r*r/1300.0); vec3 c=mix(uBg,mix(vec3(0.050,0.064,0.082),vec3(0.74,0.755,0.78),uLight)*ao,pool)+ln*pool*mix(vec3(0.02,0.05,0.08),vec3(-0.10,-0.09,-0.07),uLight); gl_FragColor=vec4(mix(uBg,c,uVis),1.0); 
      #include <colorspace_fragment>
      }` }),
    fan: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, uniforms: { ...u }, vertexShader: `attribute float aK; varying float vK; void main(){ vK=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `, fragmentShader: `uniform float uScanO, uLight; varying float vK; void main(){ float k=uScanO*(0.05+0.17*pow(vK,3.0)); float a=min(k*1.5,1.0); gl_FragColor=mix(vec4(vec3(0.16,0.5,0.95)*k,0.0),vec4(vec3(0.05,0.45,0.92)*a,a),uLight);} ` }),
    line: new THREE.LineBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: 0, depthTest: false, toneMapped: false }),
  }), [u]);
  const fan = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array([0, 1, 1]), 1)); return g; }, []);
  const boxes = useMemo(() => {
    const p: number[] = [];
    for (const f of FINDINGS) { const [x0, x1] = f.x, [y0, y1] = f.y, z = f.z, k = Math.min(x1 - x0, y1 - y0) * 0.28; for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) p.push(x, y, z, x + sx * k, y, z, x, y, z, x, y + sy * k, z); }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }, []);
  useEffect(() => () => { mixer.stopAllAction(); fan.dispose(); boxes.dispose(); }, [mixer, fan, boxes]);

  // Compile and upload long before the scene is needed, so arriving here never drops a frame.
  const { gl, camera, scene } = useThree(); const warm = useRef(0), extras = useRef<THREE.Object3D[]>([]);
  useEffect(() => {
    let dead = false; const next = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    (async () => {
      const maps = new Set<THREE.Texture>(); [b.scene, d.scene].forEach((s) => s.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) for (const v of Object.values(m)) if (v instanceof THREE.Texture) maps.add(v); }));
      for (const t of maps) { if (dead) return; gl.initTexture(t); await next(); }
      await gl.compileAsync(group.current, camera, scene); if (!dead) warm.current = 1;
    })().catch(() => {});
    return () => { dead = true; };
  }, [gl, camera, scene, b, d]);

  const clock = useRef(0); const last = useRef(0);
  useFrame((_, dt) => {
    const t = filmT(), ui = getUI(), vis = ui.mode === 'explore' ? 0 : fx.field(t);
    if (vis <= 0.004) {
      // One draw from far away, where an 18 m building is a few pixels, uploads its geometry.
      const once = warm.current === 1 && t < 11; if (once) warm.current = 2; extras.current.forEach((o) => { o.visible = !once; }); group.current.visible = once; return;
    }
    group.current.visible = true; extras.current.forEach((o) => { o.visible = true; });
    const live = !ui.paused && !ui.reduced; if (live) { clock.current += dt; mixer.update(Math.min(dt, 0.05)); }
    const c = clock.current; u.uVis.value = vis;
    const y = 8.4 - Math.cos(c * 0.42) * 7.6; field.scanY = y; u.uScanY.value = y; u.uScanO.value = vis * smooth(12.2, 12.6, t);
    const sway = Math.sin(c * 0.21);
    const dp = drone.current.position; const px = dp.x; dp.set(10.4 + sway * 2.4, 11.6 + Math.sin(c * 0.6) * 0.5, 16.5 + Math.cos(c * 0.17) * 1.2);
    const vel = dt > 0 && live ? (dp.x - px) / Math.max(dt, 0.004) : 0; last.current += (vel - last.current) * 0.05;
    drone.current.rotation.set(0.05, Math.atan2(-dp.x, FACE - dp.z), -last.current * 0.12);
    const a = fan.getAttribute('position') as THREE.BufferAttribute; a.setXYZ(0, dp.x, dp.y - 0.45, dp.z); a.setXYZ(1, -7.2, y, FACE); a.setXYZ(2, 7.2, y, FACE); a.needsUpdate = true;
    mats.line.color.set(ui.theme === 'light' ? '#0a84ff' : '#8fd0ff'); mats.line.opacity = smooth(12.45, 12.85, t) * vis * 0.95;
  });
  return (
    <group ref={group} position={[FIELD.x, ground, FIELD.z]} scale={0.001}>
      <mesh ref={(o) => { if (o) extras.current[0] = o; }} rotation-x={-Math.PI / 2} position-y={-0.05} material={mats.floor}><circleGeometry args={[260, 64]} /></mesh>
      <primitive object={b.scene} />
      <group ref={drone} rotation-order="YXZ"><primitive object={d.scene} scale={droneScale} /></group>
      <mesh ref={(o) => { if (o) extras.current[1] = o; }} geometry={fan} material={mats.fan} frustumCulled={false} renderOrder={30} />
      <lineSegments ref={(o) => { if (o) extras.current[2] = o; }} geometry={boxes} material={mats.line} frustumCulled={false} renderOrder={31} />
    </group>
  );
}
