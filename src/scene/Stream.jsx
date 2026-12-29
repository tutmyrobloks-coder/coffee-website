import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue, clamp, smooth } from '../story';
import { seeded } from './utils';
import { makeBody } from './coffee';

const N = 64, M = 14, TONGUE = 10, DROPS = 26, G = 9.5, LAST = 0.42;
const o = new THREE.Object3D();
const rnd = seeded(3);
const seeds = Array.from({ length: DROPS }, () => [rnd(), rnd(), rnd(), rnd()]);

/*
  Falling coffee: the stretch of liquid between two ages, how long ago its front left the lip and how
  long ago its end did. Pours in the story take both ages from the scroll, so they can run backward.
  The refill at the table runs on the clock.
*/
export default function Stream({ source = 'cup', side = 0 }) {
  const mesh = useRef(), drops = useRef();
  const st = useRef({ head: 0, tail: 0 }).current;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * M * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M);
      idx.push(a, b, a + M, b, b + M, a + M);
    }
    g.setIndex(idx);
    return g;
  }, []);
  const mats = useMemo(() => [makeBody(0.95, { side: THREE.DoubleSide }), makeBody(0.8)], []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.04), t = live.flowTime, H = state.viewport.height;
    const refill = source === 'refill', owner = refill ? live.refill : live.pour;
    const hide = () => { mesh.current.visible = drops.current.visible = owner.landed = false; };
    let f, end;
    if (refill) {
      f = { x: live.surface.x + side * 0.13 * live.surface.k, y: H * 0.62, z: live.surface.z, dx: 0, k: live.surface.k * 0.7 };
      end = live.surface.y;
    } else {
      f = live.lip;
      const a = live.anchors[owner.target];
      if (owner.target === 'hero') end = Math.max(-0.64, -0.72 + 1.28 * cue.rise) * H;
      else end = a ? (a.top ?? a.y) : -H;
    }
    const drop = f.y - end, T = Math.sqrt((2 * Math.max(drop, 0.001)) / G);
    let head, tail;
    if (refill) {
      if (owner.on && (st.head === 0 || st.tail > 0)) st.head = st.tail = 0;
      if (owner.on || st.head > 0) st.head += dt;
      if (!owner.on && st.head > 0) st.tail += dt;
      if (st.tail > T + LAST) st.head = st.tail = 0;
      ({ head, tail } = st);
    } else {
      head = owner.head * (T + 0.01);
      tail = owner.tail * (T + LAST);
    }
    if (head <= 0.001 || tail >= T + LAST - 0.001 || drop <= 0.02) return hide();
    owner.landed = head >= T && tail < T;
    mesh.current.visible = tail < T;
    drops.current.visible = true;

    const { k } = f, vx = f.dx * 0.62 * k, ref = 0.8, lip = !refill;
    const a0 = Math.min(tail, T), a1 = Math.min(head, T), landed = head >= T;
    if (mesh.current.visible) {
      const pos = geo.attributes.position.array;
      const yAt = (a) => f.y - 0.5 * G * a * a;
      const yHead = yAt(a1), yTail = yAt(a0), sx = Math.sign(vx) || 1;
      const tongue = lip && tail === 0 ? TONGUE : 0;
      let c = 0;
      for (let i = 0; i <= N; i++) {
        const back = tongue ? clamp(1 - i / tongue) : 0; // these rings still lie inside the vessel, behind the lip
        const age = a0 + (a1 - a0) * clamp((i - tongue) / (N - tongue)), u = age / ref;
        const y = yAt(age) - back * 0.075 * k, x = f.x + vx * age - sx * back * 0.2 * k;
        const wob = 1 + (0.1 * Math.sin(u * 21 - t * 11) + 0.07 * Math.sin(u * 37 - t * 17.6)) * clamp(u * 2.5);
        // round front, thinning tail, a small foot where it meets the surface
        const front = landed ? 1 : Math.sqrt(1 - (1 - clamp((y - yHead) / (0.16 * k))) ** 2) * (1 + 0.55 * Math.exp(-(((y - yHead - 0.12 * k) / (0.1 * k)) ** 2)));
        const rear = tail > 0 ? Math.sqrt(clamp((yTail - y) / (0.5 * k))) : 1;
        const foot = landed ? 1 + 0.9 * Math.exp(-(y - end) / (0.035 * k)) : 1;
        const thin = 0.088 * k * (0.5 + 0.5 * Math.exp(-u * 2.6)) * wob * (back ? 1 : front) * rear * foot;
        const wide = lip ? Math.exp(-u * 10) : 0;
        const braid = Math.cos(u * 19) * Math.exp(-u * 3) * (lip ? 0.38 : 0.12) * (1 - back);
        const rz = thin * (1 + wide * 1.7 + braid + back * 1.6), rx = thin * (1 - wide * 0.45 - braid * 0.6) * (1 - back * 0.75);
        const sway = Math.sin(u * 6 - t * 2.1) * 0.016 * u * k;
        // rings stand across the direction of travel, so the coffee bends over the lip instead of folding
        let tx = vx || 1e-4, ty = -G * age;
        if (refill) tx = 0, ty = -1;
        const len = Math.hypot(tx, ty) || 1, nx = -ty / len, ny = tx / len;
        for (let j = 0; j < M; j++) {
          const th = (j / M) * Math.PI * 2, cr = Math.cos(th) * rx;
          pos[c++] = x + sway + cr * nx;
          pos[c++] = y + cr * ny;
          pos[c++] = f.z + Math.sin(th) * rz;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    }

    for (let i = 0; i < DROPS; i++) {
      const [a, b, r, d] = seeds[i];
      let s = 0;
      if (i < 5 && !landed) {
        const age = head + 0.015 + a * 0.06; // thrown ahead of the front, never past the surface
        if (age < T) { o.position.set(f.x + vx * age + (b - 0.5) * 0.12 * k, f.y - 0.5 * G * age * age, f.z + (r - 0.5) * 0.12 * k); s = (0.014 + d * 0.02) * k * smooth(0, 0.08, head); }
      } else if (i >= 5 && i < 10 && tail > 0) {
        const age = tail - 0.04 - (i - 5) * 0.075; // the last drops, one by one
        if (age > 0 && age < T) { o.position.set(f.x + vx * age, f.y - 0.5 * G * age * age, f.z); s = (0.036 - (i - 5) * 0.004) * k; }
      } else if (i >= 10 && owner.landed) {
        const life = (((t * (1.5 + a * 0.8) + b) % 1) + 1) % 1, ang = r * 6.283, reach = (0.1 + 0.2 * d);
        o.position.set(f.x + vx * T + Math.cos(ang) * life * reach * k, end + (life - life * life) * (0.35 + d * 0.75) * k, f.z + Math.sin(ang) * life * reach * k);
        s = (0.008 + d * d * 0.018) * k;
      }
      o.scale.setScalar(s);
      o.updateMatrix();
      drops.current.setMatrixAt(i, o.matrix);
    }
    drops.current.instanceMatrix.needsUpdate = true;
    if (owner.landed && source === 'cup') live.hitX = f.x + vx * T;
  });

  return (
    <>
      <mesh ref={mesh} geometry={geo} material={mats[0]} frustumCulled={false} castShadow={source !== 'refill'} />
      <instancedMesh ref={drops} args={[null, null, DROPS]} material={mats[1]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
      </instancedMesh>
    </>
  );
}
