import { live, clamp, damp, lerp, smooth } from './story';

/*
  Where the coffee is. Every pour is a short film whose position is picked by scroll, so it plays
  forward on the way down, backward on the way up, and is always complete however fast the wheel turns.
*/
const RIM = 1.44, RADIUS = 0.965;
const EMPTY = 0.3, FULL = 1.2;

// tilt, front of the stream falling, coffee moving over, end of the stream falling, upright again
const film = (t) => ({
  w: smooth(0, 0.16, t) * (1 - smooth(0.86, 1, t)),
  head: clamp((t - 0.16) / 0.1),
  m: clamp((t - 0.26) / 0.52),
  tail: clamp((t - 0.78) / 0.1),
});
const span = (a, b) => () => clamp((live.s - a) / (b - a));
const films = {
  hero: { at: span(0.05, 0.72) },
  // most of it plays in the slow stretch, but it starts and ends while the page moves at full speed
  blob: { at: () => clamp(0.92 * live.hold.blob + 0.08 * clamp((live.s - 2.735) / 0.022)) },
  beaker: { at: span(2.95, 3.38) },
};
for (const k in films) Object.assign(films[k], { t: null }, film(0));

let still = 0, prev = 0, dir = 1, clock = 1;

export function stepPour(dt) {
  const s = live.s, p = live.pour, r = live.refill;
  const moved = s + live.hold.blob - prev;
  prev += moved;
  if (Math.abs(moved) > 1e-5) { dir = Math.sign(moved); still = 0; } else still += dt;
  // The liquid itself also runs backward while the page does.
  clock = damp(clock, dir < 0 && still < 0.25 ? -1 : 1, 4, dt);
  live.flowTime += dt * clock * (live.reduced ? 0.25 : 1);

  for (const k in films) {
    const f = films[k];
    let t = f.at();
    // Coffee never hangs in the air: if the page stops while it falls, the fall finishes by itself.
    if (still > 0.1) {
      if (t > 0.15 && t < 0.265) t = dir > 0 ? 0.265 : 0.15;
      else if (t > 0.775 && t < 0.885) t = dir > 0 ? 0.885 : 0.775;
    }
    f.t = f.t === null || live.reduced ? t : damp(f.t, t, still > 0.1 ? 5 : dir < 0 ? 11 : 26, dt);
    Object.assign(f, film(f.t));
  }

  // As soon as the cup stands on the table it is filled from above. Far enough back up, it is empty again.
  if (s > 5.3 && live.extra < FULL - EMPTY) r.on = true;
  if (r.on) {
    if (r.landed) live.extra = Math.min(FULL - EMPTY, live.extra + 0.34 * dt);
    if (live.extra >= FULL - EMPTY || s < 5.24) r.on = false;
  }
  if (s < 3.6) live.extra = 0;
  let fill = 1.17 - 0.75 * films.hero.m;
  fill += 0.71 * smooth(0.72, 0.95, s); // it scoops itself full on the way through the coffee
  fill = lerp(fill, 0.8, films.blob.m);
  fill = lerp(fill, EMPTY, films.beaker.m);
  live.cupFill = fill + live.extra * smooth(3.62, 3.95, s);

  p.target = s < 1.5 ? 'hero' : s > 2.88 ? 'beaker' : 'blob';
  const f = films[p.target];
  p.w = f.w;
  p.head = f.head;
  p.tail = f.tail;
  p.tilt = f.w * (Math.atan2(RIM - live.cupFill, RADIUS) + 0.07);
  p.beaker = films.beaker.m;
  p.blob = films.blob.m;
}

// These modules hold live state, so an edit here reloads the page instead of swapping half of it.
if (import.meta.hot) import.meta.hot.accept(() => location.reload());
