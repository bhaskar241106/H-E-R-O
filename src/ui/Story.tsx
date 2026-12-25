import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { APP, GRADES, IS_VIJAYAWADA, SCENARIO } from '../data/scenario';
import { CHAPTERS } from '../story/journey';
import { goTo, goToTime } from '../story/scroll';
import { rt, useUI } from '../state';
import { Go, LayerToggles, Logo } from './bits';
import { Inspector } from './Inspector';

/** A piece of copy that lives between two points on the film clock. */
function Beat({ a, z, y, className = '', inner, children }: { a: number; z?: number; y?: number; className?: string; inner?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Hidden beats must not swallow clicks; focusing one brings its moment into view.
  useEffect(() => { let id = 0, on: boolean | null = null; const f = () => { id = requestAnimationFrame(f); const v = rt.tRaw >= a - 0.02 + (a > 0 ? 0.12 : 0) && (z === undefined || rt.tRaw < z - 0.08); if (v !== on && ref.current) { on = v; ref.current.classList.toggle('beat-off', !v); } }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [a, z]);
  // Position lives on the outer box and motion on the inner one, so GSAP never fights a centring transform.
  return <div ref={ref} className={className} onFocusCapture={() => { if (rt.tRaw < a - 0.1 || (z !== undefined && rt.tRaw > z)) goToTime(z === undefined ? a + 0.6 : Math.min(a + 0.6, (a + z) / 2)); }}><div data-in={a} data-out={z} data-y={y} className={inner}>{children}</div></div>;
}
const COL = 'absolute inset-x-5 bottom-24 md:inset-x-auto md:bottom-auto md:left-10 md:top-1/2 md:w-[min(31rem,38vw)] md:-translate-y-1/2 lg:left-16';

function Hero() {
  return (
    <section id="overview" aria-labelledby="h-hero">
      <Beat a={0} z={1.05} className="absolute inset-x-5 bottom-28 md:inset-x-auto md:bottom-[13vh] md:left-10 md:w-[min(46rem,52vw)] lg:left-16">
        <p className="mb-5 text-[1.0625rem] font-medium text-accent">Multimodal disaster intelligence engine</p>
        <h1 id="h-hero" className="d1">When disaster strikes, every second matters.</h1>
        <p className="lede mt-6 max-w-[34rem]">Transforming satellite imagery, field intelligence and geospatial evidence into actionable disaster assessment.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" className="btn btn-solid" onClick={() => goTo('locate', { glide: 5 })}>Explore the Intelligence</button>
          <Go href={APP.command} arrow>Enter Command Centre</Go>
        </div>
      </Beat>
      <Beat a={0} z={0.6} y={10} className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 md:block" inner="sheet flex items-center gap-2.5 !rounded-full px-5 py-2.5">
        <span className="text-[0.9rem] font-medium">Scroll to explore</span>
        <svg aria-hidden viewBox="0 0 12 12" className="cue h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1.5v9M2.2 6.8 6 10.5l3.8-3.7" /></svg>
      </Beat>
    </section>
  );
}

function Locate() {
  const rows: [string, string][] = [['Scenario', `${SCENARIO.name}, ${SCENARIO.eventDate}`], ['Position', SCENARIO.positionLabel], ['Activation', SCENARIO.activation], ['Imagery', SCENARIO.imageryLabel], ['Damage grading', `${SCENARIO.graded.sensor}, ${SCENARIO.graded.when}`]];
  return (
    <section id="locate" aria-labelledby="h-locate">
      <Beat a={1.4} z={3.4} className={COL}>
        <h2 id="h-locate" className="d2">{IS_VIJAYAWADA ? 'Monsoon deluge hits Vijayawada, Andhra Pradesh.' : 'Storm Daniel reaches Derna, Libya.'}</h2>
        <p className="lede mt-5">{IS_VIJAYAWADA ? 'On 1 September 2024 extreme rainfall overwhelmed the Budameru rivulet and Krishna River, seen here from orbit that day. Floodwaters swept across northern Vijayawada.' : 'On 10 September 2023 the storm crossed the coast, seen here from orbit that day. Two dams above the city failed, and the flood ran through its centre to the sea.'}</p>
        <dl className="sheet mt-7 hidden px-5 py-1 text-[0.9rem] sm:block">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5 last:border-0"><dt className="text-dusk">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}
        </dl>
      </Beat>
    </section>
  );
}

function Imagery() {
  const line = useRef<HTMLDivElement>(null), l = useRef<HTMLDivElement>(null), r = useRef<HTMLDivElement>(null), drag = useRef(false);
  useEffect(() => {
    let id = 0, now = 50; const f = () => {
      id = requestAnimationFrame(f); const on = rt.t > 4.12 && rt.t < 5.42; if (!on && rt.wipeUser !== null && (rt.t < 3.9 || rt.t > 5.5)) rt.wipeUser = null; if (!line.current) return;
      const x = ((rt.wipe + 1) / 2) * innerWidth; const o = on ? Math.min(1, (rt.t - 4.12) * 6, (5.42 - rt.t) * 8) : 0;
      for (const n of [line, l, r]) { n.current!.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; n.current!.style.opacity = String(o); }
      line.current.style.pointerEvents = on ? 'auto' : 'none'; const v = Math.round((x / innerWidth) * 100); if (v !== now) { now = v; line.current.setAttribute('aria-valuenow', String(Math.min(100, Math.max(0, v)))); }
    }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, []);
  const set = (x: number) => { rt.wipeUser = Math.min(0.96, Math.max(-0.96, x)); };
  return (
    <section id="imagery" aria-labelledby="h-imagery">
      <Beat a={3.75} z={5.5} y={0} className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%]" inner="floor h-full"><i /></Beat>
      <div ref={l} className="pointer-events-none absolute left-0 top-28 opacity-0"><div className="sheet absolute right-5 w-max !rounded-[20px] px-4 py-2.5 text-right"><b className="block text-[0.9rem] font-semibold">Before event</b><span className="meta">{SCENARIO.before.sensor}<br />{SCENARIO.before.when}</span></div></div>
      <div ref={r} className="pointer-events-none absolute left-0 top-28 opacity-0"><div className="sheet absolute left-5 w-max !rounded-[20px] px-4 py-2.5"><b className="block text-[0.9rem] font-semibold">After event</b><span className="meta">{SCENARIO.after.sensor}<br />{SCENARIO.after.when}</span></div></div>
      <div ref={line} role="slider" tabIndex={0} aria-label="Compare imagery before and after the flood" aria-valuemin={0} aria-valuemax={100} aria-valuenow={50} className="divider opacity-0"
        onFocus={() => { if (rt.tRaw < 4.2 || rt.tRaw > 5.3) goToTime(4.75); }}
        onKeyDown={(e) => { const d = e.key === 'ArrowLeft' ? -0.08 : e.key === 'ArrowRight' ? 0.08 : 0; if (d) { e.preventDefault(); set((rt.wipeUser ?? rt.wipe) + d); } }}
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (drag.current) set((e.clientX / innerWidth) * 2 - 1); }} onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}>
        <span className="absolute left-1/2 top-[46%] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1d1d1f] shadow-[0_6px_24px_rgb(0_0_0/0.45)]"><svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7.5 5 3 10l4.5 5M12.5 5 17 10l-4.5 5" /></svg></span>
      </div>
      <Beat a={3.95} z={5.45} className="pointer-events-none absolute inset-x-5 bottom-24 md:inset-x-auto md:left-10 md:w-[min(40rem,52vw)] lg:left-16">
        <h2 id="h-imagery" className="d2">{IS_VIJAYAWADA ? 'Before the monsoon, and after the surge.' : 'The same ground, fifteen days apart.'}</h2>
        <p className="lede mt-4">{IS_VIJAYAWADA ? 'The Budameru basin and Krishna River banks swell across low-lying wards, leaving saturated fields and standing water across Ajit Singh Nagar and Payakapuram.' : 'The green floor of Wadi Derna is gone. Bare sediment marks the channel the water cut through the city, and a plume still hangs offshore.'}</p>
      </Beat>
    </section>
  );
}

function Twin() {
  const gl = useUI((u) => u.webgl);
  const n = IS_VIJAYAWADA ? ([null, 8560, 9589, 14962] as const) : ([null, 3, 3100, 876] as const);
  return (
    <section id="twin" aria-labelledby="h-twin">
      <Beat a={5.95} z={7.8} className={COL}>
        <h2 id="h-twin" className="d2">{IS_VIJAYAWADA ? '33,111 structures in the flood zone.' : '3,979 buildings, graded one by one.'}</h2>
        <p className="lede mt-5">{IS_VIJAYAWADA ? '145,304 footprints come from OpenStreetMap. Colours show flood-exposure grades derived from terrain elevation and the Budameru–Krishna inundation basin.' : 'Footprints come from OpenStreetMap. Colours are the official Copernicus damage grades, read by analysts two days after the flood.'}</p>
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-[0.875rem] md:mt-6 md:grid-cols-1 md:gap-2.5 md:text-[0.95rem]">
          {[3, 2, 1, 0].map((g) => <li key={g} className="flex items-baseline gap-3"><i className="h-3 w-3 shrink-0 translate-y-px rounded-full" style={{ background: GRADES[g].color }} /><span className="md:w-40">{GRADES[g].label}</span><b className="font-display text-lg font-semibold tabular-nums">{n[g]?.toLocaleString('en-US') ?? ''}</b></li>)}
        </ul>
        <p className="meta mt-5 max-w-[27rem]">Not graded means no published grade, not undamaged. Terrain is drawn 1.6 times its real height, and most building heights are estimates.</p>
        {gl && <p className="mt-4 text-[0.95rem] font-medium text-accent">Select a building to open its record.</p>}
      </Beat>
    </section>
  );
}

const STAGES = [
  { name: 'Perception', a: 8.2, z: 9.12, at: 8.7, head: 'Understand the input.', text: 'Every image arrives with a time, a place and a sensor. Those are read and checked before anything is measured.', note: IS_VIJAYAWADA ? 'Sentinel-2A, 1 Oct 2024, 04:57 UTC. UTM zone 44N, 10 m per pixel.' : 'Sentinel-2A, 22 Sep 2023, 09:21 UTC. UTM zone 34N, 10 m per pixel.' },
  { name: 'Restoration', a: 9.1, z: 9.88, at: 9.45, head: 'Restore the evidence.', text: 'Haze and blur are taken out so later stages read structure, not weather.', note: 'The haze on the left was added for this demonstration.' },
  { name: 'Recognition', a: 9.86, z: 10.6, at: 10.2, head: 'Identify the impact.', text: 'Buildings, roads and debris are located, then given a damage class with a stated confidence.', note: 'Colours shown are the EMSR696 grades, not model output.' },
  { name: 'Synthesis and reporting', a: 10.58, z: 11.4, at: 10.95, head: 'Turn evidence into intelligence.', text: 'Imagery, reports and maps become one assessment, with its uncertainty and a recommended action.', note: 'Cells ranked by destroyed buildings per 500 m square.' },
];
function Pipeline() {
  const [on, setOn] = useState(0);
  useEffect(() => { let id = 0, k = -1; const f = () => { id = requestAnimationFrame(f); const s = STAGES.findLastIndex((x) => rt.tRaw >= x.a - 0.02); if (s !== k) { k = s; setOn(Math.max(0, s)); } }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  return (
    <section id="intelligence" aria-labelledby="h-intel">
      <Beat a={8.15} z={11.4} className="absolute inset-x-5 top-[5.5rem] md:inset-x-auto md:left-10 md:top-[17vh] lg:left-16">
        <h2 id="h-intel" className="sr-only">The four-stage intelligence pipeline</h2>
        <ol className="flex gap-5 md:flex-col md:gap-0">
          {STAGES.map((s, i) => <li key={s.name}><button type="button" onClick={() => goToTime(s.at)} aria-current={i === on ? 'step' : undefined} className={`flex min-h-10 items-center gap-3 text-left text-[0.95rem] font-semibold transition-colors duration-300 ${i === on ? 'text-paper' : i < on ? 'text-mist' : 'text-dusk hover:text-mist'}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums transition-colors duration-300 ${i === on ? 'border-signal bg-signal text-white' : i < on ? 'border-none/70 text-none' : 'border-line'}`}>{i < on ? <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Done"><path d="m2.5 6.3 2.3 2.3 4.7-5" /></svg> : i + 1}</span><span className="hidden md:inline">{s.name}</span></button></li>)}
        </ol>
      </Beat>
      {STAGES.map((s) => (
        <Beat key={s.name} a={s.a} z={s.z} className="absolute inset-x-5 bottom-24 md:inset-x-auto md:bottom-[17vh] md:left-10 md:w-[min(29rem,36vw)] lg:left-16">
          <h3 className="d2 !text-[clamp(1.6rem,2.9vw,3rem)]">{s.head}</h3>
          <p className="lede mt-4">{s.text}</p>
          <p className="meta mt-4">{s.note}</p>
        </Beat>
      ))}
    </section>
  );
}

const W = { image: 0.6, text: 0.4 }, LIMIT = 0.3;
function Dial({ label, value, set, color }: { label: string; value: number; set: (v: number) => void; color: string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-[0.875rem]"><span className="text-mist">{label}</span><b className="font-display text-xl font-semibold tabular-nums">{value.toFixed(2)}</b></span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => set(+e.target.value)} className="dial" style={{ '--c': color, '--p': `${value * 100}%` } as CSSProperties} />
    </label>
  );
}
function Fusion() {
  const [img, setImg] = useState(0.86), [txt, setTxt] = useState(0.34);
  const a = img * W.image, b = txt * W.text, fused = a + b, gap = Math.abs(img - txt), conflict = gap > LIMIT, share = fused ? a / fused : 0.5;
  return (
    <section id="fusion" aria-labelledby="h-fusion">
      <Beat a={11.95} z={14.0} className="absolute inset-x-5 top-[5.5rem] md:inset-x-auto md:left-10 md:top-[15vh] md:w-[27vw] xl:w-[27rem] lg:left-16">
        <h2 id="h-fusion" className="d3 md:!text-[clamp(1.5rem,2.35vw,2.4rem)]">Two sources. Different perspectives. One <span className="whitespace-nowrap">evidence-aware</span> assessment.</h2>
        <div className="sheet mt-7 hidden p-5 md:block">
          <h3 className="font-semibold">Image evidence</h3>
          <p className="mt-1 text-[0.9rem] leading-relaxed text-soft">Field view: roof gone between the gables, front wall breached, rubble across the access. Reads as destroyed.</p>
          <p className="meta mt-1.5">Optical scene available. No radar scene in this scenario.</p>
        </div>
      </Beat>
      <Beat a={12.2} z={14.0} className="absolute right-10 top-[24vh] hidden w-[min(19rem,24vw)] md:block lg:right-32">
        <div className="sheet p-5">
          <h3 className="font-semibold">Text evidence</h3>
          <blockquote className="mt-1 text-[0.9rem] leading-relaxed text-soft">“Front wall cracked, people still on the lower floors. Road passable on foot.”</blockquote>
          <p className="meta mt-1.5">Ground report: structural, position and time attached. Reads as minor.</p>
        </div>
      </Beat>
      <Beat a={12.45} z={14.0} className="absolute inset-x-4 bottom-20 md:inset-x-auto md:bottom-[9.5vh] md:left-1/2 md:w-[min(56rem,74vw)] md:-translate-x-1/2">
        <div className="sheet grid gap-x-8 gap-y-3 p-5 md:grid-cols-[1fr_auto_1fr] md:items-center md:px-7">
          <Dial label="Image score" value={img} set={setImg} color="var(--color-signal)" />
          <div className="order-first text-center md:order-none md:w-52">
            <p className="text-[0.8125rem] font-semibold text-mist">Sentry Fusion Engine</p>
            <output className="font-display text-5xl font-semibold tabular-nums tracking-[-0.03em]" aria-label="Fused severity score">{fused.toFixed(2)}</output>
            <div aria-hidden className="mx-auto mt-2 flex h-1.5 w-full gap-px overflow-hidden rounded-full"><i className="bg-signal transition-[flex-grow] duration-200" style={{ flexGrow: share }} /><i className="bg-cyan transition-[flex-grow] duration-200" style={{ flexGrow: 1 - share }} /></div>
            <p className="meta mt-1.5">Image {Math.round(share * 100)}%, text {Math.round((1 - share) * 100)}%</p>
          </div>
          <Dial label="Text score" value={txt} set={setTxt} color="var(--color-cyan)" />
          <p role="status" className={`flex flex-wrap items-center justify-center gap-x-2.5 rounded-full px-5 py-2.5 text-center text-[0.9rem] font-semibold transition-colors duration-300 md:col-span-3 ${conflict ? 'bg-warn/14 text-warn-t' : 'bg-none/12 text-none-t'}`}>
            {conflict ? <>Sources disagree by {gap.toFixed(2)}. Held for human verification.</> : <>Sources agree within {LIMIT.toFixed(2)}. Assessment can proceed.</>}
          </p>
          <p className="meta text-center md:col-span-3">Illustrative values, weighted {W.image} image and {W.text} text. Move either score to see the result change.</p>
        </div>
      </Beat>
    </section>
  );
}

function Geospatial() {
  const gl = useUI((u) => u.webgl), external = APP.connected;
  return (
    <section id="geospatial" aria-labelledby="h-geo">
      <Beat a={14.65} z={16.4} className={COL}>
        <h2 id="h-geo" className="d2 !text-[clamp(1.6rem,3vw,3.1rem)]">From fragmented evidence to a clearer picture of where help is needed.</h2>
        <p className="lede mt-5">{IS_VIJAYAWADA ? 'Govt General Hospital and Payakapuram Medical Centre were 6.9 km apart by road. With flooded segments removed, no route in the mapped area connects them, while a 5.2 km corridor to Priority Cell 1 stays open.' : 'Derna’s two hospitals were 3.7 km apart by road. With every destroyed segment removed, no route in the mapped area connects them. A 3.7 km route on the west bank stays open.'}</p>
        {gl && <LayerToggles className="mt-6" />}
        {gl || external ? <Go href={APP.map} className="btn btn-solid mt-6" arrow>Explore the 3D Geospatial Map</Go> : <p className="mt-6 rounded-[20px] bg-warn/14 px-5 py-4 text-[0.95rem]">You are seeing a still. The interactive 3D map needs WebGL, which is off or unavailable in this browser.</p>}
        <p className="meta mt-4 max-w-[26rem]">Columns count destroyed buildings per 500 m cell. Routes are computed for illustration and are not for operational use.</p>
      </Beat>
    </section>
  );
}

function Platform() {
  return (
    <section id="platform" aria-labelledby="h-platform">
      <Beat a={17.1} className="absolute inset-x-5 top-[13vh] mx-auto max-w-[66rem] md:top-[14vh]" inner="flex flex-col items-center text-center">
        <Logo className="text-[2.5rem] md:text-[3.4rem]" />
        <h2 id="h-platform" className="d2 mt-8 !text-[clamp(1.55rem,3.3vw,3.3rem)]">See the damage. Understand the evidence. Prioritize the response.</h2>
        <p className="lede mt-5 max-w-[44rem]">A multimodal disaster intelligence platform connecting satellite imagery, field evidence, AI‑based damage assessment and geospatial response planning.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Go href={APP.command} className="btn btn-solid" arrow>Launch Sentry</Go>
          <Go href={APP.map}>Explore 3D Intelligence</Go>
          <Go href={APP.fusion}>View Fusion Dashboard</Go>
        </div>
      </Beat>
    </section>
  );
}

export function Story() {
  const chapter = useUI((u) => u.chapter), film = useUI((u) => u.mode === 'film'), gl = useUI((u) => u.webgl);
  // Copy sits left; a soft shade keeps it readable over bright ground without boxing it in.
  const shade = chapter === 3 || chapter === 6 || chapter === 1 || chapter === 4;
  return (
    <>
      <div aria-hidden className={`shade ${shade ? 'shade-on' : ''} ${chapter === 0 ? 'shade-hero' : ''}`} />
      <Hero /><Locate /><Imagery /><Twin /><Pipeline /><Fusion /><Geospatial /><Platform />
      {film && gl && (chapter === 3 || chapter === 6) && <Inspector className="absolute bottom-24 right-5 z-20 md:bottom-auto md:right-16 md:top-28 lg:right-24" />}
      <p className="sr-only" aria-live="polite">{CHAPTERS[chapter].label}</p>
    </>
  );
}
