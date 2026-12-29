import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

/*
  The whole site is one timeline measured in "story units":
  0 hero, 1 about, 2 services, 3 pricing, 4 projects, 5 contact.
  Scroll position picks the moment, so scrolling back replays it backwards exactly.
*/
export const SECTIONS = ['hero', 'about', 'services', 'pricing', 'projects', 'contact'];

const coarse = matchMedia('(pointer: coarse)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;

// Mutable values read inside the render loop. Nothing here triggers a React render.
export const live = {
  s: 0,
  target: 0,
  y: 0,
  scrollY: 0,
  // progress through the stretch where the page slows down for a pour
  hold: { blob: 0 },
  flowTime: 0,
  time: 0,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  coarse,
  low: weak || (coarse && small),
  intro: 0,
  pointer: { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0 },
  spin: { a: 0, v: 0 },
  anchors: {},
  lip: { x: 0, y: 0, z: 0, dx: -1, k: 1 },
  surface: { x: 0, y: 0, z: 0 },
  webHover: 0,
  ripples: [],
  moka: { yaw: -0.5, pitch: 0, vy: 0, open: 0 },
  shape: { from: 0, to: 0, mix: 1, poke: 0 },
  level: 0.44,
  ring: { offset: 0, vel: 0, turn: 0, drag: false, focus: 0, active: 0, front: null },
  refill: { on: false, landed: false },
  stir: { want: false, speed: 0, wet: 0, up: 0, x: 0, z: 0, el: null },
  cupFill: 1.17,
  extra: 0, // coffee added at the table
  pour: { beaker: 0, blob: 0, w: 0, tilt: 0, head: 0, tail: 0, landed: false, target: 'hero' },
  cubes: [{}, {}, {}],
  splash: 0,
};

// Scroll-driven state. Positions are in half-viewport units.
export const cue = {};
if (import.meta.env.DEV) window.__story = { live, cue };

const tracks = (portrait) => ({
  x: [[0, portrait ? -0.1 : 0.52], [0.3, portrait ? 0.12 : 0.55], [0.62, portrait ? 0.2 : 0.46], [1.02, portrait ? 0.26 : 0.64], [1.55, portrait ? 0.2 : 0.62], [1.9, portrait ? -0.5 : -0.62], [2.08, portrait ? -0.5 : -0.62], [2.27, portrait ? 0.66 : 0.64], [2.42, portrait ? 0.7 : 0.7], [2.55, portrait ? 0.56 : 0.66], [2.7, 0.3]],
  y: [[0, portrait ? 0.02 : 0.2], [0.3, portrait ? 0.14 : 0.24], [0.62, 0.02], [1.02, portrait ? -0.31 : -0.12], [1.55, portrait ? -0.36 : -0.3], [1.9, portrait ? 0.72 : 0.56], [2.08, portrait ? 0.74 : 0.6], [2.28, portrait ? -0.1 : -0.08], [2.4, portrait ? 0.1 : 0.02], [2.54, portrait ? 0.84 : 0.66], [2.7, 0.7]],
  z: [[0, 0], [3.44, 0], [3.6, 2.5], [3.74, 2.6], [4.02, 0]],
  scale: [[0, 1.4], [0.3, 1.36], [0.62, 1.3], [1.02, 1.2], [1.55, 1.1], [1.9, 0.6], [2.52, 0.55]],
  pitch: [[0, 0.36], [0.3, 0.2], [0.62, 0.15], [1.02, 0.42], [1.9, 0.3], [2.6, 0.3], [2.75, 0.16], [3.45, 0.16], [3.9, 0.26], [4.8, 0.3], [5.25, 0.44]],
  tiltZ: [[0, -0.13], [0.2, -0.05], [0.64, -0.05], [1.0, -0.28], [1.3, 0.16], [1.55, -0.2], [1.75, 0.3], [2.0, -0.08], [2.28, 0.12], [2.55, -0.06], [2.68, 0], [3.44, 0], [3.7, -0.1], [4.0, 0], [4.12, 0], [4.6, 0.3], [5.0, -0.14], [5.22, 0.05], [5.27, -0.02], [5.31, 0]],
  tiltX: [[0, 0.02], [0.62, 0], [1.1, -0.18], [1.5, 0.16], [1.9, 0], [4.12, 0], [4.7, -0.2], [5.2, 0]],
  spin: [[0, -0.16], [0.24, 0], [0.62, 0], [1.05, 5.4], [1.55, 7.2], [1.9, 11.8], [2.12, 12.0], [2.28, 12.9], [2.52, 12.2], [2.68, 12.566], [2.765, 12.566], [2.97, 18.85], [3.54, 18.85], [4.02, 24.9], [5.25, 31.197]],
  rise: [[0, 0], [0.24, 0], [0.62, 1]],
  milk: [[0, 0], [1.5, 0], [1.86, 1]],
  drip: [[0, 0], [3.5, 0], [3.82, 1]],
  dusk: [[0, 0], [4.2, 0], [5.1, 1]],
  dockBlob: [[0, 0], [2.54, 0], [2.74, 1]],
  dockBeaker: [[0, 0], [2.762, 0], [2.975, 1]],
  dockRing: [[0, 0], [3.56, 0], [4.02, 1]],
  dockSaucer: [[0, 0], [4.1, 0], [5.25, 1]],
  ring: [[0, 0], [4, 0], [5, 0.2]],
  key: [[0, 4.3], [1, 3.6], [1.6, 3.6], [1.85, 3.5], [3.6, 3.5], [3.95, 3.6], [5.2, 4.2]],
  env: [[0, 0.6], [1, 0.58], [1.55, 0.6], [1.85, 0.95], [3.6, 0.95], [3.95, 0.62], [5.2, 0.56]],
});

// These run 0 to 1 once and keep their own curves. Everything else moves through its keyframes without stopping at them.
const EASE = { rise: 'sine.inOut', milk: 'sine.in', drip: 'sine.in', dusk: 'sine.inOut', ring: 'none', dockBlob: 'sine.inOut', dockBeaker: 'sine.inOut', dockRing: 'sine.inOut', dockSaucer: 'sine.inOut' };

// One curve through all keyframes with no corners in speed, and no overshoot past a keyframe (Fritsch-Butland tangents).
function curve(f) {
  const n = f.length, d = [], m = [0];
  for (let i = 0; i < n - 1; i++) d.push((f[i + 1][1] - f[i][1]) / (f[i + 1][0] - f[i][0]));
  for (let i = 1; i < n - 1; i++) {
    const h0 = f[i][0] - f[i - 1][0], h1 = f[i + 1][0] - f[i][0], w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (w0 + w1) / (w0 / d[i - 1] + w1 / d[i]));
  }
  m.push(0);
  return (i, t) => {
    const h = f[i + 1][0] - f[i][0], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * f[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * f[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

let plays = [];
export function buildTimeline(portrait) {
  const all = tracks(portrait);
  plays = Object.keys(all).map((key) => {
    const f = all[key], ease = EASE[key] && gsap.parseEase(EASE[key]);
    return { key, f, at: ease ? (i, t) => f[i][1] + (f[i + 1][1] - f[i][1]) * ease(t) : curve(f) };
  });
  seek(live.s);
}
export function seek(s) {
  for (const { key, f, at } of plays) {
    const last = f.length - 1;
    if (s <= f[0][0]) cue[key] = f[0][1];
    else if (s >= f[last][0]) cue[key] = f[last][1];
    else {
      let i = 0;
      while (s >= f[i + 1][0]) i++;
      cue[key] = at(i, (s - f[i][0]) / (f[i + 1][0] - f[i][0]));
    }
  }
}

// Scroll position to story time. Slow stretches are cut out first: while one plays, the story itself waits.
let tops = [], holds = [];
const clean = (y) => holds.reduce((n, h) => n - Math.min(h.len, Math.max(0, y - h.at)), y);
const withHolds = (n) => holds.reduce((y, h) => (y > h.at + 0.5 ? y + h.len : y), n);
const toStory = (y) => {
  const n = clean(y);
  let i = 0;
  while (i < SECTIONS.length - 1 && n >= tops[i + 1]) i++;
  return i + (n - tops[i]) / (tops[i + 1] - tops[i]);
};

// One smoothed scroll position drives everything, so no part can run ahead of another.
export function stepScroll(dt) {
  if (live.reduced || Math.abs(live.y - live.scrollY) < 0.05) live.y = live.scrollY;
  else live.y = damp(live.y, live.scrollY, 45, dt); // the wheel is already smoothed, so stay close to the page
  live.s = toStory(live.y);
  for (const h of holds) {
    const t = (live.hold[h.name] = clamp((live.y - h.at) / h.len));
    // The page never stops: it keeps drifting up, only slower than the wheel.
    if (t !== h.t) h.pin.style.transform = `translateY(${(-(h.t = t) * h.drift).toFixed(1)}px)`;
  }
}

let lenis;
export function startScroll() {
  const measure = () => {
    holds = [...document.querySelectorAll('[data-hold]')].map((el) => {
      const pin = el.querySelector('.pin');
      return { pin, drift: parseFloat(getComputedStyle(pin).getPropertyValue('--drift')) * innerHeight, name: el.dataset.hold, at: el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(pin).top), len: Math.max(1, el.offsetHeight - pin.offsetHeight) };
    });
    tops = SECTIONS.map((id) => clean(document.getElementById(id).getBoundingClientRect().top + scrollY));
    const last = document.getElementById('contact');
    tops.push(tops[tops.length - 1] + last.offsetHeight);
    live.scrollY = scrollY;
    live.target = toStory(scrollY);
  };
  const trigger = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onRefresh: measure,
    onUpdate: () => { live.scrollY = scrollY; live.target = toStory(scrollY); },
  });
  measure();
  live.y = live.scrollY;
  stepScroll(0);
  let tick;
  if (!live.reduced) {
    lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.9,
      // Going back is a rewind, so it glides: softer steps, a longer ease-out.
      virtualScroll: (e) => {
        const back = e.deltaY < 0;
        lenis.options.lerp = back ? 0.065 : 0.085;
        if (back) e.deltaY *= 0.85;
        return true;
      },
    });
    lenis.on('scroll', ScrollTrigger.update);
    tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
  }
  return () => {
    trigger.kill();
    if (tick) gsap.ticker.remove(tick);
    lenis?.destroy();
    lenis = null;
  };
}

// Where a section reads best once you jump to it, in story units.
const REST = { hero: 0, about: 1.25, services: 2.03, pricing: 3.42, projects: 4, contact: 5.5 };
// Long jumps go behind a wave of coffee instead of rushing the whole story past the viewer.
let jumping = false;
export function goTo(id) {
  if (jumping) return;
  const i = SECTIONS.indexOf(id), rest = REST[id];
  const y = withHolds(tops[i] + (rest - i) * (tops[i + 1] - tops[i]));
  const jump = () => {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
    ScrollTrigger.update();
    live.y = live.scrollY = y;
    live.target = toStory(y);
    stepScroll(0);
    live.jumped = true;
  };
  const wave = document.querySelector('.wave');
  if (live.reduced || !wave) return jump();
  if (Math.abs(rest - live.s) < 0.7) return lenis.scrollTo(y, { duration: 1.6 });
  jumping = true;
  const down = rest < live.s ? -1 : 1;
  gsap.timeline({ onComplete: () => (jumping = false) })
    .set(wave, { visibility: 'visible' })
    .fromTo(wave, { yPercent: 100 * down }, { yPercent: 0, duration: 0.62, ease: 'power2.inOut' })
    .add(jump)
    .to(wave, { yPercent: -100 * down, duration: 0.75, ease: 'power2.inOut' }, '+=0.22')
    .set(wave, { visibility: 'hidden' });
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// These modules hold live state, so an edit here reloads the page instead of swapping half of it.
if (import.meta.hot) import.meta.hot.accept(() => location.reload());
