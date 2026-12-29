import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { live, damp } from '../story';
import { seeded } from './utils';
import { beanGeometry } from './Beans';

const paint = (g, color, vary = 0) => {
  const c = new THREE.Color(color), n = g.attributes.position.count, out = new Float32Array(n * 3), r = seeded(n);
  for (let i = 0; i < n; i++) { const k = 1 - vary * r(); out.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};

const sugar = () => paint(new RoundedBoxGeometry(1.3, 1.3, 1.3, 3, 0.13), '#fbf3e4', 0.07);

// A quill of cinnamon: bark rolled in from both sides.
function cinnamon() {
  const path = [];
  for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI * 3.1, r = 0.1 + 0.055 * a / Math.PI * 1.5; path.push([0.34 + Math.cos(a + Math.PI) * r * -1, Math.sin(a) * r]); }
  const half = path.reverse(), all = [...half, ...half.map(([x, y]) => [-x, y]).reverse()].slice(2, -2);
  const wall = 0.028, s = new THREE.Shape(), side = (k) => all.map(([x, y], i) => {
    const p = all[Math.max(0, i - 1)], q = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return new THREE.Vector2(x - ((q[1] - p[1]) / l) * wall * k, y + ((q[0] - p[0]) / l) * wall * k);
  });
  s.setFromPoints([...side(1), ...side(-1).reverse()]);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: false, curveSegments: 2 });
  return paint(g.translate(0, 0, -1.7), '#9a5426', 0.22);
}

function anise() {
  const parts = [], r = seeded(5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, len = 0.92 + r() * 0.24;
    const pod = new THREE.SphereGeometry(1, 16, 12), p = pod.attributes.position;
    for (let k = 0; k < p.count; k++) { // pointed at the tip, split open along the top
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = (x + 1) / 2, w = 0.3 * (1 - 0.65 * t * t);
      p.setXYZ(k, (0.1 + t * 1.05) * len, y * w * 0.85 - (y > 0 ? 0.2 * Math.exp(-((z / 0.38) ** 2)) * Math.sin(Math.PI * t) : 0) + 0.12 * t * t, z * w * 0.8);
    }
    pod.computeVertexNormals();
    parts.push(paint(pod, '#74381a', 0.12).rotateY(a));
    parts.push(paint(new THREE.SphereGeometry(0.105, 10, 8).scale(1.5, 0.7, 1).translate(0.62 * len, 0.06, 0), '#d79a56').rotateY(a));
  }
  return mergeGeometries(parts);
}

function cookie() {
  const r = seeded(11), body = new THREE.LatheGeometry([[0.0001, -0.16], [0.86, -0.16], [0.99, -0.08], [1.0, 0.02], [0.9, 0.13], [0.6, 0.19], [0.3, 0.2], [0.0001, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.03 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7);
    p.setXYZ(i, x * k, p.getY(i) + (p.getY(i) > 0 ? 0.025 * Math.sin(x * 9) * Math.cos(z * 8) : 0), z * k);
  }
  body.computeVertexNormals();
  const parts = [paint(body, '#cf9450', 0.12)];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, d = 0.24 * Math.sqrt(i) + 0.05;
    parts.push(paint(new RoundedBoxGeometry(0.2, 0.15, 0.17, 2, 0.05).rotateY(r() * 3).rotateX((r() - 0.5) * 0.7).translate(Math.cos(a) * d, 0.19 - 0.05 * d, Math.sin(a) * d), '#35160a'));
  }
  return mergeGeometries(parts);
}

const bean = () => { const g = beanGeometry(), c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.115, c.getY(i) * 0.034, c.getZ(i) * 0.012); g.deleteAttribute('uv'); return g.toNonIndexed(); };
const MAKE = { bean, sugar, cinnamon, anise, cookie };

/*
  Small things from a coffee table that drift through the empty corners. Each one belongs to a stage:
  x is in half screens, y is how far above the stage's centre it floats (also half screens), and `p`
  is how fast it passes compared with the page. They dodge the cursor and the cup.
*/
//     kind        stage        x      y      z     p    size  wide screens only
const BITS = [
  ['sugar',    'web',         -0.1,   0.56, -1.0, 0.86, 0.16],
  ['anise',    'web',         -0.34, -0.98, -0.6, 1.12, 0.3, 1],
  ['bean',     'web',          0.93,  0.98,  0.6, 1.2,  0.2],
  ['bean',     'web',         -0.05, -0.62, -1.5, 0.8,  0.16, 1],
  ['bean',     'interactive',  0.42,  0.42, -1.2, 0.84, 0.18],
  ['sugar',    'interactive',  0.88,  0.1,  -0.5, 1.1,  0.17],
  ['cookie',   'interactive',  0.52, -0.72, -1.4, 0.88, 0.36, 1],
  ['bean',     'interactive',  0.9,  -0.8,   0.8, 1.22, 0.2],
  ['cinnamon', 'spatial',      0.86,  0.72, -1.0, 0.9,  0.27],
  ['bean',     'spatial',     -0.92,  0.55, -0.6, 1.1,  0.18],
  ['sugar',    'spatial',      0.02, -0.92, -0.8, 1.12, 0.16, 1],
  ['bean',     'spatial',      0.82, -1.05, -1.6, 0.85, 0.16],
  ['anise',    'blob',        -0.62,  0.62, -0.9, 0.9,  0.3],
  ['sugar',    'blob',         0.86,  0.7,  -1.2, 1.1,  0.17],
  ['cinnamon', 'blob',        -0.7,  -0.78, -1.0, 1.1,  0.25, 1],
  ['bean',     'blob',         0.66, -0.66, -0.4, 0.88, 0.19],
  ['cookie',   'beaker',       0.93, -0.5,  -1.6, 1.12, 0.36],
  ['bean',     'beaker',       0.05,  0.86, -1.0, 0.9,  0.18, 1],
  ['anise',    'beaker',       0.04, -0.52, -1.2, 0.85, 0.24, 1],
  ['sugar',    'beaker',       0.95,  0.42, -0.6, 1.15, 0.15],
  ['bean',     'ring',        -0.9,  -0.06, -1.4, 0.9,  0.2],
  ['bean',     'ring',         0.93,  0.36, -0.8, 1.15, 0.2],
  ['anise',    'ring',         0.86, -0.24, -1.6, 0.86, 0.25, 1],
];

const o = new THREE.Object3D();
export default function Bits() {
  const root = useRef(), refs = useRef({});
  const kinds = useMemo(() => Object.entries(MAKE).map(([kind, make]) => {
    const r = seeded(kind.length * 13);
    return { kind, geo: make(), list: BITS.filter((b) => b[0] === kind).map(([, stage, x, y, z, p, size, wide]) => ({ stage, x, y, z, p, size, wide, rx: r() * 6, ry: r() * 6, spin: (r() < 0.5 ? -1 : 1) * (0.14 + r() * 0.16), a: r() * 6, v: 0, ox: 0, oy: 0 })) };
  }), []);
  useFrame(({ viewport: { width: W, height: H } }, delta) => {
    const g = root.current;
    g.visible = live.s > 1.55 && live.s < 5.1;
    if (!g.visible) return;
    const dt = Math.min(delta, 0.04), t = live.time, tall = W / H < 0.8, mx = live.pointer.x * W * 0.5, my = live.pointer.y * H * 0.5, cup = live.cupPos;
    for (const { kind, list } of kinds) {
      const m = refs.current[kind];
      let on = false;
      list.forEach((b, i) => {
        const a = live.anchors[b.stage], depth = (12 - b.z) / 12;
        const sx = b.x * W * 0.5, sy = (a?.y ?? 99) * b.p + b.y * H * 0.5 + Math.sin(t * 0.55 + b.rx) * 0.07;
        const seen = Math.abs(sy) < H * 0.62 && !(tall && b.wide);
        o.scale.setScalar(0.0001);
        if (seen) {
          on = true;
          const dx = sx + b.ox - mx, dy = sy + b.oy - my, d = Math.hypot(dx, dy) + 0.001, push = live.coarse ? 0 : Math.max(0, 1 - d / 1.3) ** 2;
          const ux = sx - cup.x, uy = sy - cup.y, u = Math.hypot(ux, uy) + 0.001, room = Math.max(0, 1.75 * live.surface.k + b.size - u);
          b.ox = damp(b.ox, (dx / d) * push * 0.9 + (ux / u) * room, 4, dt);
          b.oy = damp(b.oy, (dy / d) * push * 0.9 + (uy / u) * room, 4, dt);
          b.v = damp(b.v, b.spin * (1 + push * 14), 3, dt);
          b.a += b.v * dt;
          o.position.set((sx + b.ox) * depth, (sy + b.oy) * depth, b.z);
          // flat things keep their face toward the viewer, the rest tumble
          if (kind === 'anise' || kind === 'cookie') o.rotation.set(1.05 + 0.3 * Math.sin(t * 0.4 + b.rx), b.a, 0.25 * Math.sin(t * 0.33 + b.ry));
          else o.rotation.set(b.rx + b.a, b.ry + b.a * 0.7, 0);
          o.scale.setScalar(b.size * (tall ? 0.7 : 1));
        }
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.visible = on;
      if (on) m.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group ref={root}>
      {kinds.map(({ kind, geo, list }) => (
        <instancedMesh key={kind} ref={(m) => (refs.current[kind] = m)} args={[geo, null, list.length]} frustumCulled={false}>
          <meshStandardMaterial vertexColors roughness={kind === 'bean' ? 0.42 : 0.78} />
        </instancedMesh>
      ))}
    </group>
  );
}

// The same things at rest on the table, beside the saucer.
export function TableBits() {
  const geo = useMemo(() => ({ cookie: cookie(), cinnamon: cinnamon(), bean: bean() }), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), []);
  const M = (kind, position, rotation, scale) => <mesh geometry={geo[kind]} material={mat} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;
  return (
    <>
      {/* one lies flat, the other has its edge on the table and leans on it */}
      <group position={[-2.95, 0, -0.15]} rotation-y={-0.3}>
        {M('cookie', [0, 0.085, 0], [0, 0.4, 0], 0.52)}
        {M('cookie', [0.41, 0.34, 0], [0, 0, -0.61], 0.5)}
      </group>
      {M('cinnamon', [2.35, 0.1, -1.75], [0, 1.05, 0], 0.34)}
      {M('bean', [-1.95, 0.05, 1.25], [0, 0.6, 0], 0.11)}
      {M('bean', [-2.25, 0.05, 1.42], [0, 2.1, 0], 0.1)}
      {M('bean', [1.75, 0.05, -1.2], [0, 1.2, 0], 0.11)}
    </>
  );
}
