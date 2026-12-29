import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, clamp, damp, smooth } from '../story';
import { restingSpoon } from './spoon';
import { CUP_H } from './cupGeometry';

const V = () => new THREE.Vector3();
const cup = V(), tip = V(), top = V(), c1 = V(), c2 = V(), p = V(), ax = V(), ay = V(), az = V(), one = new THREE.Vector3(1, 1, 1);
const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qRest = new THREE.Quaternion(), pRest = V(), sc = V();
const FRONT = new THREE.Vector3(0.25, 0, 1);

// seconds: over the cup, down into it, stirring, up, back to the saucer
const OVER = 0.95, IN = 1.35, OUT = 4.05, UP = 4.45, HOME = 5.45, TURNS = 3;
const LEN = 2.05;

// Click the spoon and it gets up, stirs the coffee and lies down again.
export default function Spoon({ root, material }) {
  const mesh = useRef();
  const geo = useMemo(() => restingSpoon(), []);
  const rest = useMemo(() => {
    geo.userData.rest.decompose(pRest, qRest, sc);
    return { p: pRest.clone(), q: qRest.clone(), inv: geo.userData.rest.clone().invert() };
  }, [geo]);
  const st = useRef({ t: null, w: 1 }).current;

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.04), g = root.current, s = live.stir, m = mesh.current;
    s.speed = 0;
    if (!g.visible || !live.cupObject) { st.t = null; s.want = false; return; }
    g.updateMatrixWorld();
    const there = live.s > 5.24;
    if (!there) s.want = false;
    // a click during the pour waits for the cup to fill
    if (s.want && there && st.t === null && !live.refill.on && live.extra > 0.6) { s.want = false; st.t = 0; st.w = 1; }

    s.up = 0;
    if (st.t === null) m.matrix.identity();
    else {
      st.t += dt;
      st.w = there ? 1 : damp(st.w, 0, 9, dt); // the page moved on: put it back at once
      const t = st.t;
      inv.copy(g.matrixWorld).invert();
      live.cupObject.getWorldPosition(cup).applyMatrix4(inv);
      const floor = cup.y - CUP_H * 0.575, rim = floor + CUP_H * 1.15;
      const u = clamp((t - IN) / (OUT - IN)), e = u * u * (3 - 2 * u), ang = 0.9 + e * TURNS * Math.PI * 2;
      const down = smooth(OVER, IN, t) * (1 - smooth(OUT, UP, t));
      const r = 0.4 * smooth(IN - 0.1, IN + 0.35, t) * (1 - smooth(OUT - 0.35, OUT + 0.1, t));
      tip.set(cup.x + Math.cos(ang) * r, rim + 0.3 + (floor + 0.36 - rim - 0.3) * down, cup.z + Math.sin(ang) * r);
      // the hand holds the far end nearly still while the bowl goes round
      top.set(cup.x + 0.42 + Math.cos(ang) * r * 0.25, tip.y + LEN, cup.z + 0.12 + Math.sin(ang) * r * 0.25);
      ax.subVectors(top, tip).normalize();
      az.crossVectors(ax, FRONT).normalize();
      ay.crossVectors(az, ax);
      q.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
      p.copy(tip);

      // between saucer and cup it travels in a high curve, so it clears the rim
      const k = t < OVER ? smooth(0, OVER, t) : t > UP ? 1 - smooth(UP, HOME, t) : 1;
      s.up = smooth(0.2, 0.8, k) * st.w; // the silver turns toward the light as it rises
      if (k < 1) {
        c1.copy(rest.p); c1.y += 2.1; c1.z += 0.7;
        c2.copy(tip); c2.y += 0.45; c2.z += 0.3;
        const n = 1 - k;
        p.set(0, 0, 0).addScaledVector(rest.p, n * n * n).addScaledVector(c1, 3 * n * n * k).addScaledVector(c2, 3 * n * k * k).addScaledVector(tip, k * k * k);
        q.slerpQuaternions(rest.q, q.clone(), smooth(0.05, 0.75, k));
      }
      if (st.w < 1) { p.lerpVectors(rest.p, p.clone(), st.w); q.slerpQuaternions(rest.q, q.clone(), st.w); }
      m.matrix.compose(p, q, one).multiply(rest.inv);
      if (down > 0.5 && there) {
        s.speed = u > 0 && u < 1 ? (6 * u * (1 - u) * TURNS * Math.PI * 2) / (OUT - IN) : 0;
        live.cupObject.worldToLocal(top.copy(tip).applyMatrix4(g.matrixWorld));
        s.x = top.x; s.z = top.z;
      }
      if (t > HOME || st.w < 0.01) { st.t = null; m.matrix.identity(); }
    }
    m.matrixWorldNeedsUpdate = true;

    // the button lies along the resting spoon
    if (s.el) {
      const at = (x, out) => out.set(x, 0, 0).applyMatrix4(geo.userData.rest).applyMatrix4(g.matrixWorld).project(camera);
      at(-0.08, tip); at(LEN + 0.08, top);
      const x0 = (tip.x * 0.5 + 0.5) * size.width, y0 = (0.5 - tip.y * 0.5) * size.height, x1 = (top.x * 0.5 + 0.5) * size.width, y1 = (0.5 - top.y * 0.5) * size.height;
      s.el.style.width = `${Math.hypot(x1 - x0, y1 - y0).toFixed(1)}px`;
      s.el.style.transform = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px) rotate(${Math.atan2(y1 - y0, x1 - x0).toFixed(3)}rad) translateY(-50%)`;
    }
  });
  return <mesh ref={mesh} geometry={geo} material={material} matrixAutoUpdate={false} castShadow receiveShadow />;
}
