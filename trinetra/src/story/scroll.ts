import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { getUI, rt, setUI } from '../state';
import { CHAPTERS, FILM, chapterAt, type ChapterId } from './journey';

gsap.registerPlugin(ScrollTrigger);
let lenis: Lenis | null = null;
const film = () => document.getElementById('film')!;
const yAt = (t: number) => film().offsetTop + (t / FILM) * (film().offsetHeight - innerHeight);

/** Wires page scroll to the film clock and scrubs every `[data-in]` beat on one GSAP timeline. */
export function startScroll() {
  const reduced = getUI().reduced;
  if (!reduced) {
    lenis = new Lenis({
      duration: 1.15,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      prevent: (node) => !!node.closest?.('.trinetra-command-shell, [data-lenis-prevent]'),
    });
    lenis.on('scroll', ScrollTrigger.update);
  }
  const tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);

  const tl = gsap.timeline({ defaults: { overwrite: false } });
  gsap.utils.toArray<HTMLElement>('[data-in]').forEach((el) => {
    const a = parseFloat(el.dataset.in!), z = el.dataset.out ? parseFloat(el.dataset.out) : null, dy = reduced ? 0 : parseFloat(el.dataset.y ?? '36');
    if (a > 0) tl.fromTo(el, { opacity: 0, y: dy }, { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out' }, a);
    if (z !== null) tl.fromTo(el, { opacity: 1, y: 0 }, { opacity: 0, y: -dy * 0.8, duration: 0.26, ease: 'power1.in', immediateRender: false }, z - 0.26);
  });
  gsap.utils.toArray<HTMLElement>('[data-drift]').forEach((el) => {
    const [a, z, d] = el.dataset.drift!.split(',').map(Number); if (!reduced) tl.fromTo(el, { yPercent: 0 }, { yPercent: d, duration: z - a, ease: 'none' }, a);
  });
  tl.set({}, {}, FILM);
  const st = ScrollTrigger.create({ trigger: film(), start: 'top top', end: 'bottom bottom', animation: tl, scrub: reduced ? true : 0.35, onUpdate: (s) => { rt.tRaw = s.progress * FILM; } });
  rt.tRaw = rt.t = st.progress * FILM; setUI({ chapter: chapterAt(rt.tRaw) });
  if (getUI().mode === 'explore') lenis?.stop();
  // A shared link such as /#fusion opens on that chapter.
  const linked = CHAPTERS.find((c) => '#' + c.id === location.hash && c.rest > 0);
  if (linked) requestAnimationFrame(() => { const y = yAt(linked.rest); if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); rt.tRaw = rt.t = linked.rest; });
  if (import.meta.env.DEV) Object.assign(window, { __film: (t: number) => { if (lenis) lenis.scrollTo(yAt(t), { immediate: true, force: true }); else window.scrollTo(0, yAt(t)); rt.tRaw = rt.t = t; } });
  return () => { st.kill(); tl.kill(); lenis?.destroy(); lenis = null; gsap.ticker.remove(tick); };
}

export const lockScroll = (on: boolean) => { if (on) lenis?.stop(); else lenis?.start(); document.documentElement.classList.toggle('locked', on); };

export const refreshScroll = () => {
  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    lenis?.resize();
    if (getUI().mode !== 'explore') lenis?.start();
  });
};

/** Neighbouring chapters glide. Longer hops cut through black, so nobody is flown across five scenes. */
export async function goTo(id: ChapterId, opts: { glide?: number } = {}) {
  const c = CHAPTERS.find((k) => k.id === id)!; const y = yAt(c.rest); const hop = Math.abs(c.rest - rt.tRaw);
  if (getUI().reduced) return window.scrollTo(0, y);
  if (opts.glide || hop < 3) return lenis?.scrollTo(y, { duration: opts.glide ?? 1.6, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), lock: false });
  const v = document.getElementById('veil')!;
  await v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out', fill: 'forwards' }).finished;
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
  ScrollTrigger.update(); rt.tRaw = c.rest; rt.t = c.rest - 0.12;
  await new Promise((r) => setTimeout(r, 90));
  v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, easing: 'ease-out', fill: 'forwards' });
}

export function setMode(mode: 'film' | 'explore', route = 'overview') {
  if (getUI().mode === mode && (mode === 'film' || getUI().exploreRoute === route)) return;
  const v = document.getElementById('veil')!;
  v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: 'forwards' }).finished.then(() => {
    setUI({ mode, exploreRoute: route, picked: null, zone: null, layers: { flood: true, buildings: true, roads: true, zones: true, routes: true } });
    lockScroll(mode === 'explore');
    const hash = mode === 'explore' ? (route && route !== 'overview' ? `#command-centre/${route}` : '#command-centre') : location.pathname + location.search;
    history.replaceState(null, '', hash);
    setTimeout(() => v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' }), 160);
  });
}
export function goToTime(t: number) {
  const y = yAt(t); if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo(0, y);
}
/** Product links share one rule: a hash opens something on this page, anything else is a normal navigation. */
export function follow(e: { preventDefault(): void }, href: string) {
  if (href === '#command-centre') { e.preventDefault(); setMode('explore', 'overview'); }
  else if (href.startsWith('#command-centre/')) { e.preventDefault(); setMode('explore', href.slice('#command-centre/'.length)); }
  else if (href.startsWith('#')) { e.preventDefault(); goTo(href.slice(1) as ChapterId); }
}
