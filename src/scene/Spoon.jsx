import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, clamp, damp } from '../story';
import { restingSpoon } from './spoon';
import { CUP_H } from './cupGeometry';

const V = () => new THREE.Vector3();
const cup = V(), tip = V(), top = V(), c1 = V(), c2 = V(), p = V(), ax = V(), ay = V(), az = V(), one = new THREE.Vector3(1, 1, 1);
const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qRest = new THREE.Quaternion(), pRest = V(), sc = V();
const FRONT = new THREE.Vector3(0.25, 0, 1);

// Starts and stops with no jump in speed or in acceleration.
const ease = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * u * (u * (u * 6 - 15) + 10); };
/*
  One unbroken gesture, in seconds. Every part starts before the previous one is over:
  it is still sinking when it begins to turn, and still turning when it begins to rise.
*/
const ACROSS = [0, 1.75], DOWN = [1.05, 2.25], START = [1.75, 3.0], STOP = [4.5, 5.9], UP = [5.35, 6.6], BACK = [5.75, 7.5], END = 8.1;
const TURN = 4.6; // radians per second at full speed
const LEN = 2.05;

// Click the spoon and it gets up, stirs the coffee and lies down again.
export default function Spoon({ root, material }) {
  const mesh = useRef();
  const geo = useMemo(() => restingSpoon(), []);
  const rest = useMemo(() => {
    geo.userData.rest.decompose(pRest, qRest, sc);
    return { p: pRest.clone(), q: qRest.clone(), inv: geo.userData.rest.clone().invert() };
  }, [geo]);
  const st = useRef({ t: null, w: 1, ang: 0, p1: V(), p2: V(), q1: new THREE.Quaternion(), q2: new THREE.Quaternion() }).current;

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.04), g = root.current, s = live.stir, m = mesh.current;
    s.speed = s.wet = s.up = 0;
    const { uLine, uFilm } = material.stain;
    if (live.extra === 0) uLine.value = 0; // a new visit starts with a clean spoon
    if (!g.visible || !live.cupObject) { st.t = null; s.want = false; m.matrix.identity(); return; }
    g.updateMatrixWorld();
    const there = live.s > 5.24;
    if (!there) s.want = false;
    // a click during the pour waits for the cup to fill
    if (s.want && there && st.t === null && !live.refill.on && live.extra > 0.6) {
      Object.assign(st, { t: 0, w: 1, ang: 2.5 });
      st.p1.copy(rest.p); st.p2.copy(rest.p); st.q1.copy(rest.q); st.q2.copy(rest.q);
    }
    s.want = s.want && st.t === null;

    if (!s.wet) uFilm.value = damp(uFilm.value, 0.85, 0.8, dt); // most of it runs off
    if (st.t === null) m.matrix.identity();
    else {
      const t = (st.t += dt);
      st.w = there ? 1 : damp(st.w, 0, 7, dt); // the page moved on: put it back
      inv.copy(g.matrixWorld).invert();
      live.cupObject.getWorldPosition(cup).applyMatrix4(inv);
      const floor = cup.y - CUP_H * 0.575, rim = floor + CUP_H * 1.15;
      const down = ease(...DOWN, t) * (1 - ease(...UP, t)), run = ease(...START, t) * (1 - ease(...STOP, t));
      st.ang += TURN * run * dt;
      const r = 0.43 * ease(START[0] - 0.3, START[1], t) * (1 - ease(STOP[0], STOP[1] + 0.3, t));
      const cx = Math.cos(st.ang) * r, cz = Math.sin(st.ang) * r;
      tip.set(cup.x + cx, rim + 0.24 + (floor + 0.34 - rim - 0.24) * down, cup.z + cz);
      // held slanted, as a hand would: the far end draws a smaller circle a moment behind the bowl
      const la = st.ang - 0.45 * run;
      top.set(cup.x + 0.78 + Math.cos(la) * r * 0.42, tip.y + 1.86, cup.z + 0.2 + Math.sin(la) * r * 0.42);
      ax.subVectors(top, tip).normalize();
      az.crossVectors(ax, FRONT).normalize();
      ay.crossVectors(az, ax);
      q.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
      p.copy(tip);

      // between saucer and cup it travels in one low curve that clears the rim
      const k = ease(...ACROSS, t) * (1 - ease(...BACK, t));
      s.up = k * k * st.w; // the silver turns toward the light as it rises
      if (k < 1) {
        c1.copy(rest.p); c1.y += 1.5; c1.z += 0.55; c1.x += 0.15;
        c2.copy(tip); c2.y = Math.max(c2.y, rim + 0.24) + 0.5; c2.z += 0.45;
        const n = 1 - k;
        p.set(0, 0, 0).addScaledVector(rest.p, n * n * n).addScaledVector(c1, 3 * n * n * k).addScaledVector(c2, 3 * n * k * k).addScaledVector(tip, k * k * k);
        q.slerpQuaternions(rest.q, q.clone(), k);
      }
      if (st.w < 1) { p.lerpVectors(rest.p, p, st.w); q.slerpQuaternions(rest.q, q.clone(), st.w); }
      // two soft followers in a row round off whatever is left
      const f = 1 - Math.exp(-16 * dt);
      st.p1.lerp(p, f); st.p2.lerp(st.p1, f);
      st.q1.slerp(q, f); st.q2.slerp(st.q1, f);
      m.matrix.compose(st.p2, st.q2, one).multiply(rest.inv);

      // where the spoon breaks the surface
      const level = floor + Math.max(live.cupFill, 0.35) * 1.15;
      ax.set(1, 0, 0).applyQuaternion(st.q2);
      const deep = level - st.p2.y;
      if (deep > 0 && there && Math.hypot(st.p2.x - cup.x, st.p2.z - cup.z) < 0.9) {
        top.copy(st.p2).addScaledVector(ax, deep / Math.max(ax.y, 0.3));
        live.cupObject.worldToLocal(top.applyMatrix4(g.matrixWorld));
        s.x = top.x; s.z = top.z;
        s.wet = clamp(deep / 0.25);
        uLine.value = Math.max(uLine.value, deep / Math.max(ax.y, 0.3));
        uFilm.value = 1.15;
        s.speed = TURN * run * s.wet;
      }
      if (t > END || st.w < 0.004) { st.t = null; m.matrix.identity(); }
    }
    m.matrixWorldNeedsUpdate = true;

    // the button lies along the resting spoon
    if (s.el) {
      const at = (x, out) => out.set(x, 0, 0).applyMatrix4(geo.userData.rest).applyMatrix4(g.matrixWorld).project(camera);
      at(-0.08, tip); at(LEN + 0.08, top);
      const x0 = (tip.x * 0.5 + 0.5) * size.width, y0 = (0.5 - tip.y * 0.5) * size.height, x1 = (top.x * 0.5 + 0.5) * size.width, y1 = (0.5 - top.y * 0.5) * size.height;
      const css = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px) rotate(${Math.atan2(y1 - y0, x1 - x0).toFixed(3)}rad) translateY(-50%)`;
      if (css !== st.css) { s.el.style.transform = st.css = css; s.el.style.width = `${Math.hypot(x1 - x0, y1 - y0).toFixed(1)}px`; }
    }
  });
  return <mesh ref={mesh} geometry={geo} material={material} matrixAutoUpdate={false} castShadow receiveShadow />;
}
