import { band, logTrack, smooth, track } from './track';

/**
 * The whole film on one clock. `t` counts viewport heights scrolled, so a chapter from
 * 3.4 to 5.6 takes 2.2 screens of scrolling. Camera, scene and copy all read from here.
 */
export const CHAPTERS = [
  { id: 'overview', label: 'Overview', from: 0, rest: 0 },
  { id: 'locate', label: 'Locate', from: 1.2, rest: 2.55 },
  { id: 'imagery', label: 'Before & After', from: 3.5, rest: 4.75 },
  { id: 'twin', label: 'Digital twin', from: 5.7, rest: 6.95 },
  { id: 'intelligence', label: 'Intelligence', from: 7.9, rest: 8.75 },
  { id: 'fusion', label: 'Evidence fusion', from: 11.6, rest: 13.05 },
  { id: 'geospatial', label: 'Geospatial', from: 14.1, rest: 15.55 },
  { id: 'platform', label: 'Platform', from: 16.6, rest: 17.8 },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]['id'];
/** Scroll length of the film in viewport heights. The footer follows it. */
export const FILM = 17.8;

export const chapterAt = (t: number) => {
  let i = 0;
  CHAPTERS.forEach((c, k) => { if (t >= c.from) i = k; });
  return i;
};

export const EARTH_R = 6371;
/** The still shown at a given moment when motion is reduced: one per chapter, one per pipeline stage. */
export const stillAt = (t: number) => {
  const c = CHAPTERS[chapterAt(t)];
  return c.id !== 'intelligence' ? c.rest : t >= 10.58 ? 10.95 : t >= 9.86 ? 10.2 : t >= 9.1 ? 9.5 : c.rest;
};
/** Where the illustrative field set stands, in scene km. Fog hides the twin completely by the time it is visible. */
export const FIELD = { x: 0.16, z: -0.42 };

// --- camera -----------------------------------------------------------------
// The camera orbits a target. `focus` moves that target from Earth's centre (0) to the ground (1);
// it only changes while the camera is exactly overhead, where both give the same view.
export const cam = {
  /** Camera distance above the surface / from the ground target, in km. */
  dist: logTrack([
    [0, 14500], [0.5, 13800], [1.5, 8000], [2.2, 4300], [2.75, 2300], [3.15, 900], [3.6, 170], [4.05, 27], [4.5, 19], [5.35, 17.5],
    [5.95, 8.2], [6.5, 4.9], [7.3, 3.7], [7.75, 4.6], [8.4, 15.2], [11.0, 14.6], [11.45, 8], [11.9, 0.9], [12.3, 0.1], [12.7, 0.072], [13.8, 0.065],
    [14.15, 0.2], [14.6, 3.6], [15.1, 6.9], [16.1, 6.4], [16.55, 26], [16.95, 900], [17.35, 7600], [17.8, 10500],
  ]),
  focus: track([[2.25, 0], [2.7, 1], [16.9, 1], [17.05, 0]]),
  az: track([[0, -16], [0.6, -14], [1.7, -5], [2.25, 0], [3.6, 0], [4.5, 0], [5.3, 0], [6.1, -24], [7.4, 14], [8.4, 38], [11.0, 46], [11.9, 30], [12.6, 22], [13.8, 48], [14.6, 8], [15.2, -22], [16.2, -6], [16.6, 0], [17.05, 0], [17.8, 26]]),
  el: track([[0, 60], [0.6, 62], [1.7, 80], [2.2, 90], [3.5, 90], [4.1, 86], [5.3, 78], [6.1, 42], [7.4, 34], [8.4, 31], [11.0, 28], [11.9, 20], [12.5, 7], [13.8, 11], [14.6, 40], [15.2, 43], [16.2, 36], [16.6, 78], [16.85, 90], [17.05, 90], [17.8, 40]]),
  x: track([[4.0, 0], [4.6, 0.1], [5.3, 0.1], [6.1, 0.35], [7.4, 0.4], [8.4, 0.35], [11.0, 0.35], [11.8, FIELD.x], [14.2, FIELD.x], [15.1, 0.35], [16.3, 0.3], [16.7, 0]]),
  y: track([[4.6, 0], [6.1, 0.05], [7.6, 0.1], [8.4, 2.1], [11.0, 2.3], [11.7, 0.02], [12.3, 0.0088], [13.8, 0.0092], [14.6, 0], [16.3, 0.05]]),
  z: track([[4.0, 0], [4.6, -0.4], [5.3, -0.5], [6.1, -0.55], [7.4, -0.75], [8.4, -0.55], [11.0, -0.55], [11.8, FIELD.z], [14.2, FIELD.z], [15.1, -0.35], [16.3, -0.4], [16.7, 0]]),
  fov: track([[0, 30], [2.2, 34], [4.4, 36], [6.4, 40], [8.4, 30], [11.0, 30], [12.3, 34], [13.8, 32], [15.1, 36], [16.4, 38], [17.8, 30]]),
  /** Horizontal / vertical frame offset in NDC, so the subject sits clear of the copy. */
  ox: track([[0, 0.42], [0.6, 0.38], [1.6, 0.26], [2.6, 0.22], [3.3, 0.2], [4.0, 0], [5.3, 0], [6.1, 0.2], [7.4, 0.22], [8.4, 0.27], [11.0, 0.27], [12.0, 0], [13.8, 0], [15.1, 0.24], [16.2, 0.22], [16.9, 0], [17.8, 0]]),
  oy: track([[0, -0.3], [0.8, -0.18], [2.0, 0], [11.2, 0], [12.4, 0.25], [13.8, 0.25], [14.8, 0], [16.9, 0], [17.8, -1.75]]),
};

// --- scene parameters ---------------------------------------------------------
export const fx = {
  sunAz: track([[0, 96], [1.6, 70], [2.6, 33], [16.6, 33], [17.8, 100]]),
  sunEl: track([[0, -14], [0.6, -8], [1.6, 34], [2.6, 58], [16.6, 58], [17.8, 34]]),
  /** Light theme: the sun faces the visitor in space, so the globe is by day and dark copy stays readable over it. */
  sunAzLight: track([[0, -52], [1.6, 10], [2.6, 33], [16.6, 33], [17.8, 0]]),
  sunElLight: track([[0, 44], [1.6, 50], [2.6, 58], [16.6, 58], [17.8, 52]]),
  stars: (t: number) => 1 - smooth(2.6, 3.3, t) + smooth(16.9, 17.3, t),
  clouds: (t: number) => 1 - smooth(1.7, 2.5, t) + smooth(17.0, 17.5, t),
  /** 12° regional imagery patched into the globe. */
  region: (t: number) => smooth(1.3, 2.1, t) * (1 - smooth(17.0, 17.5, t)),
  storm: (t: number) => band(t, 1.7, 2.3, 2.95, 3.4),
  ring: (t: number) => band(t, 1.35, 1.8, 3.3, 3.7),
  libya: (t: number) => band(t, 1.45, 1.9, 2.8, 3.2),
  orbits: (t: number) => 1 - smooth(1.7, 2.4, t),
  wide: (t: number) => smooth(3.2, 3.62, t) * (1 - smooth(16.7, 16.95, t)),
  /** 0 natural colour, 1 dark analytical grade. */
  grade: (t: number) => smooth(5.45, 6.1, t),
  /** Before → after divider in NDC x: everything right of it is the later image. */
  wipe: track([[4.15, 1.08], [4.75, 0.06], [5.3, -0.5], [5.6, -1.1]]),
  scan: (t: number) => band(t, 3.7, 4.0, 4.4, 4.8),
  flood: (t: number) => smooth(5.75, 6.6, t),
  build: (t: number) => smooth(5.7, 6.7, t),
  roads: (t: number) => smooth(5.9, 6.5, t) * (1 - 0.7 * smooth(7.9, 8.3, t) * (1 - smooth(14.0, 14.4, t))),
  stack: (t: number) => smooth(7.85, 8.45, t) * (1 - smooth(11.05, 11.45, t)),
  /** Active pipeline stage, 0–3, continuous. */
  stage: track([[8.4, 0], [8.95, 0], [9.2, 1], [9.7, 1], [9.95, 2], [10.4, 2], [10.65, 3]]),
  field: (t: number) => band(t, 11.75, 12.25, 13.95, 14.2),
  fog: (t: number) => band(t, 11.35, 11.95, 14.1, 14.5),
  response: (t: number) => smooth(14.5, 15.0, t) * (1 - smooth(16.35, 16.6, t)),
  route: (t: number) => smooth(14.75, 15.4, t),
};
