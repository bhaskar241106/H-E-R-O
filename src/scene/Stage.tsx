import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadCity, loadGlobe, loadGround, loadRegion, type City, type Ground } from '../data/load';
import { fx } from '../story/journey';
import { getUI, rt, setUI, useUI } from '../state';
import { Buildings } from './Buildings';
import { Field } from './Field';
import { Globe } from './Globe';
import { LabelDriver, LabelLayer } from './labels';
import { Response, Stack } from './Response';
import { Rig, filmT } from './Rig';
import { Orbits, Stars } from './Space';
import { Terrain } from './Terrain';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/** One retry for a dropped connection. After that the page moves to stills. */
const twice = <T,>(f: () => Promise<T>) => f().catch(() => wait(1500).then(f));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Resolves once the film nears a point, or after a quiet moment so a slow reader never waits. */
async function near(t: number, idleMs: number) {
  const end = performance.now() + idleMs;
  while (rt.tRaw < t && getUI().mode === 'film' && performance.now() < end) await wait(120);
}

function Loader({ onRegion, onGround, onCity, onGlobe }: { onGlobe: (m: Awaited<ReturnType<typeof loadGlobe>>) => void; onRegion: (r: Awaited<ReturnType<typeof loadRegion>>) => void; onGround: (g: Ground) => void; onCity: (c: City) => void }) {
  const { gl } = useThree();
  useEffect(() => {
    let dead = false;
    /** One upload per frame, so decoding a set never shows up as a dropped scroll. */
    const prime = async (ts: THREE.Texture[]) => { for (const t of ts) { if (dead) return; gl.initTexture(t); await frame(); } };
    (async () => {
      const big = getUI().tier === 'high' && gl.capabilities.maxTextureSize >= 8192;
      const maps = await twice(() => loadGlobe(big ? 8192 : 4096)); await prime([...maps]); if (dead) return; onGlobe(maps); setUI({ progress: 1 });
      await frame(); await frame(); setUI({ ready: true });
      const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      await near(0.04, saver ? 1e9 : 1600);
      const region = await twice(loadRegion); await prime([region[0], region[1]]); if (dead) return; onRegion(region);
      await near(0.35, saver ? 1e9 : 1200);
      const ground = await twice(loadGround); await prime([...ground.wide, ...ground.detail, ground.flood]); if (dead) return; onGround(ground); setUI({ regionReady: true });
      const city = await twice(loadCity); await prime([...city.stack]); await frame(); if (dead) return; onCity(city); setUI({ detailReady: true });
    })().catch((e) => { console.error('Scene assets failed to load, showing stills', e); setUI({ webgl: false }); });
    return () => { dead = true; };
  }, [gl]); // eslint-disable-line
  return null;
}

/** Studio light for the three glTF models. The ground and globe light themselves. */
function Lights() {
  const { scene, gl } = useThree(); const key = useRef<THREE.DirectionalLight>(null!), rim = useRef<THREE.DirectionalLight>(null!);
  useEffect(() => { const p = new THREE.PMREMGenerator(gl); const env = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env; scene.environmentIntensity = 0.34; return () => { scene.environment = null; env.dispose(); p.dispose(); }; }, [gl, scene]);
  useFrame(() => { const f = fx.field(filmT()); key.current.position.set(f > 0 ? -0.75 : 0.9, f > 0 ? 0.62 : 0.45, f > 0 ? 0.7 : 0.5); key.current.intensity = f > 0 ? 3.1 : 3.4; key.current.color.set(f > 0 ? '#ffd9ae' : '#fff2df'); rim.current.intensity = f > 0 ? 2.1 : 0.7; });
  return <><directionalLight ref={key} /><directionalLight ref={rim} position={[0.8, 0.5, -0.8]} color="#5aa8ff" /></>;
}

/** Steps resolution down when frames run long. Never steps back up, to avoid visible pumping. */
function Governor() {
  const { setDpr, viewport } = useThree(); const s = useRef({ n: 0, t: 0, dpr: viewport.dpr });
  useFrame((_, dt) => {
    if (!getUI().detailReady || document.hidden || dt > 0.25) return; const q = s.current; q.n++; q.t += dt;
    if (q.n < 90) return; const avg = q.t / q.n; q.n = 0; q.t = 0; if (avg > 1 / 42 && q.dpr > 0.8) { q.dpr = Math.max(0.8, q.dpr * 0.85); setDpr(q.dpr); }
  });
  return null;
}

export default function Stage() {
  const tier = useUI((u) => u.tier), explore = useUI((u) => u.mode === 'explore'), ready = useUI((u) => u.ready), reduced = useUI((u) => u.reduced), chapter = useUI((u) => u.chapter);
  const [maps, setMaps] = useState<Awaited<ReturnType<typeof loadGlobe>> | null>(null);
  const [region, setRegion] = useState<Awaited<ReturnType<typeof loadRegion>> | null>(null);
  const [ground, setGround] = useState<Ground | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  // Reduced motion shows one still per chapter; a short fade replaces the flight between them.
  useEffect(() => { if (reduced) wrap.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' }); }, [reduced, chapter]);
  const cap = tier === 'high' ? 1.75 : tier === 'medium' ? 1.4 : 1;
  return (
    <>
      <div className={`fixed inset-0 ${explore ? 'z-10 touch-none' : 'z-0'} transition-opacity duration-1000`} style={{ opacity: ready ? 1 : 0 }}>
        <div ref={wrap} className="h-full w-full">
          <Canvas flat={false} dpr={[1, cap]} camera={{ fov: 30, near: 1, far: 60000, position: [0, 9000, 0] }} gl={{ antialias: tier !== 'low', powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: import.meta.env.DEV }}
            onCreated={({ gl, camera, scene }) => { gl.setClearColor('#070B12'); gl.toneMappingExposure = 1.05; camera.matrixAutoUpdate = true; if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __scene: scene, __cam: camera }); gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setUI({ webgl: false }); }); }}>
            <Rig dem={ground?.dem ?? null} />
            <Loader onGlobe={setMaps} onRegion={setRegion} onGround={setGround} onCity={setCity} />
            {ready && <Lights />}
            <Stars count={tier === 'low' ? 1400 : tier === 'medium' ? 2600 : 4600} />
            {maps && <Globe maps={maps as [THREE.Texture, THREE.Texture, THREE.Texture]} region={region} />}
            <Suspense fallback={null}>{maps && <Orbits />}</Suspense>
            {ground && <Terrain ground={ground} seg={tier === 'low' ? 128 : 256} />}
            {ground && city && <><Buildings set={city.buildings} dem={ground.dem} /><Response ground={ground} city={city} /><Stack ground={ground} city={city} /></>}
            <Suspense fallback={null}>{ground && city && <Field dem={ground.dem} />}</Suspense>
            <LabelDriver ground={ground} />
            <Governor />
          </Canvas>
        </div>
      </div>
      <LabelLayer ground={ground} />
      {ground && <span hidden data-ground="ready" />}
    </>
  );
}
