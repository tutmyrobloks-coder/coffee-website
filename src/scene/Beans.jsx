import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, damp, lerp, smooth } from '../story';
import { seeded } from './utils';

export function beanGeometry() {
  const g = new THREE.SphereGeometry(1, 36, 26);
  const p = g.attributes.position, v = new THREE.Vector3();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const flat = v.y > 0 ? 0.32 : 0.62;
    const seam = v.y > 0 ? Math.exp(-Math.pow((v.x - 0.09 * Math.sin(v.z * 3.2)) / 0.085, 2)) * (1 - Math.pow(Math.abs(v.z), 6)) : 0;
    p.setXYZ(i, v.x * 0.72, v.y * flat - seam * 0.17, v.z);
    const s = 1 - seam * 0.72;
    col.set([s, s * (1 - seam * 0.08), s * (1 - seam * 0.12)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const o = new THREE.Object3D(), c = new THREE.Color();

export default function Beans() {
  const ref = useRef();
  const n = live.low ? 22 : 46;
  const geo = useMemo(beanGeometry, []);
  const tint = useMemo(() => new Float32Array(n * 3).fill(1), [n]);
  const beans = useMemo(() => {
    const r = seeded(21);
    return Array.from({ length: n }, (_, i) => {
      const front = i % 9 === 0;
      return {
        x: (r() - 0.5) * 1.15, y: (r() - 0.5) * 2.1, z: front ? 2 + r() * 2.2 : -4 + r() * 4.6,
        s: 0.13 + r() * 0.1, rx: r() * 6, ry: r() * 6, w: (r() - 0.5) * 0.7, ox: 0, oy: 0, tone: r(),
      };
    });
  }, [n]);

  useFrame(({ viewport }, delta) => {
    const s = live.s, m = ref.current;
    m.visible = s > 0.5 && s < 2.15;
    if (!m.visible) return;
    const dt = Math.min(delta, 0.04), W = viewport.width, H = viewport.height;
    const mx = live.pointer.x * W * 0.5, my = live.pointer.y * H * 0.5;
    beans.forEach((b, i) => {
      const depth = (12 - b.z) / 12;
      const x = b.x * W * depth;
      // the cup sinks, so the beans drift up past it
      const y = (b.y * 0.5 + (s - 1.22) * (1.15 + (b.z + 4) * 0.09)) * H * depth + Math.sin(live.time * 0.6 + b.rx) * 0.06;
      const dx = x / depth - mx, dy = y / depth - my, d = Math.hypot(dx, dy) + 0.001;
      const push = live.coarse ? 0 : Math.max(0, 1 - d / 1.5) ** 2 * 0.9;
      // and they make room for the paragraph
      const tx = x / depth - (W > H ? 0.33 : 0) * W, ty = y / depth + 0.36 * H, e = Math.hypot(tx / 2.6, ty / 0.95);
      const clear = Math.max(0, 1 - e) * 1.5 * Math.sign(ty || 1);
      // nothing floats through the cup
      const cup = live.cupPos, kr = 1.75 * (live.surface.k || 1);
      const ux = x + b.ox - cup.x, uy = y + b.oy - cup.y, uz = b.z - cup.z, ud = Math.hypot(ux, uy) + 0.001;
      const room = Math.sqrt(Math.max(0, kr * kr - uz * uz)), out = Math.max(0, room - ud);
      b.ox = damp(b.ox, (dx / d) * push, 4, dt) + (ux / ud) * out;
      b.oy = damp(b.oy, (dy / d) * push + clear, 4, dt) + (uy / ud) * out;
      const turn = live.time * b.w + s * 3 * Math.sign(b.w) + (Math.abs(b.ox) + Math.abs(b.oy)) * 1.6;
      o.position.set(x + b.ox, y + b.oy, b.z);
      o.rotation.set(b.rx + turn, b.ry + turn * 0.6, 0);
      // Beans sink out of sight behind the words, so the text always stays clean.
      const land = W > H, px = (x + b.ox) / depth, py = (y + b.oy) / depth;
      const words = Math.hypot((px + (land ? 0.2 : 0) * W) / ((land ? 0.4 : 0.6) * W), (py - (land ? 0.01 : 0.15) * H) / ((land ? 0.31 : 0.2) * H));
      const lines = Math.hypot((px - (land ? 0.29 : 0) * W) / ((land ? 0.27 : 0.6) * W), (py + 0.385 * H) / (0.13 * H));
      const reading = smooth(0.8, 0.95, s) * (1 - smooth(1.5, 1.62, s));
      o.scale.setScalar(Math.max(0.0001, b.s * lerp(1, Math.min(smooth(0.85, 1.12, words), smooth(0.85, 1.12, lines)), reading)));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (!m.userData.tinted) m.setColorAt(i, c.set('#3a1b0c').lerp(new THREE.Color('#6e3b1c'), b.tone));
    });
    m.userData.tinted = true;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, null, n]} frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[tint, 3]} />
      <meshPhysicalMaterial vertexColors roughness={0.42} />
    </instancedMesh>
  );
}
