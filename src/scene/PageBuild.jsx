import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { live, damp, smooth, lerp } from '../story';
import { ramp, seeded, shade, softShadowTexture } from './utils';

const CERAMIC = '#fffcf6', COFFEE = '#8a3c14', DARK = '#3b1408', LATTE = '#e39c50', CREAM = '#fbd9a6';
// x, y, w, h, depth, layer, colour
const BLOCKS = [
  [0, 0, 4.6, 3.3, 0.12, 0, CERAMIC],
  [-1.92, 1.38, 0.42, 0.16, 0.08, 1, DARK],
  [1.1, 1.38, 0.3, 0.09, 0.06, 1, CREAM],
  [1.5, 1.38, 0.3, 0.09, 0.06, 1, CREAM],
  [1.95, 1.38, 0.36, 0.18, 0.1, 2, COFFEE],
  [0.98, 0.42, 2.2, 1.42, 0.14, 1, COFFEE],
  [-1.18, 0.88, 1.78, 0.26, 0.1, 2, DARK],
  [-1.42, 0.52, 1.3, 0.26, 0.1, 2, DARK],
  [-1.3, 0.16, 1.54, 0.07, 0.05, 1, LATTE],
  [-1.42, 0.02, 1.3, 0.07, 0.05, 1, LATTE],
  [-1.76, -0.28, 0.62, 0.2, 0.14, 3, COFFEE],
  [-1.52, -0.98, 1.12, 0.92, 0.1, 1, CREAM],
  [-0.14, -0.98, 1.38, 0.92, 0.1, 1, LATTE],
  [1.38, -0.72, 1.4, 0.4, 0.1, 1, CREAM],
  [1.03, -1.2, 0.7, 0.44, 0.1, 1, DARK],
  [1.77, -1.2, 0.62, 0.44, 0.1, 1, CREAM],
];

export default function PageBuild() {
  const group = useRef(), shadow = useRef(), items = useRef([]);
  const st = useRef({ ex: 0, rx: 0, ry: 0 }).current;
  const parts = useMemo(() => {
    const r = seeded(11);
    return BLOCKS.map(([x, y, w, h, d, layer, color]) => ({
      x, y, layer, color, d,
      geo: shade(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.045, d * 0.42, h * 0.42)), (px, py) => ramp(layer ? [0.66, 0.5, 0.4] : [0.97, 0.9, 0.8], [1, 1, 1], 0.5 + (py / h - px / w) * 0.55)),
      z: layer === 0 ? 0 : 0.06 + d / 2,
      fx: (r() - 0.5) * 7, fy: -2.5 - r() * 3, fz: 1 + r() * 3.5, r1: (r() - 0.5) * 5, r2: (r() - 0.5) * 5, delay: r() * 0.35,
    }));
  }, []);
  const orb = useMemo(() => parts.length, [parts]);

  useFrame(({ viewport }, delta) => {
    const a = live.anchors.web, g = group.current;
    if (!a) return;
    g.visible = a.visible;
    if (!a.visible) return;
    const dt = Math.min(delta, 0.04);
    const build = smooth(-0.95, -0.02, a.y / viewport.height);
    st.ex = damp(st.ex, live.webHover, 6, dt);
    st.rx = damp(st.rx, -0.24 - live.pointer.y * 0.16, 4, dt);
    st.ry = damp(st.ry, -0.46 + live.pointer.x * 0.22, 4, dt);
    g.position.set(a.x, a.y, 0);
    g.scale.setScalar(a.k);
    g.rotation.set(st.rx, st.ry, 0.05);
    items.current.forEach((m, i) => {
      if (!m) return;
      const p = parts[i] || { x: 1.35, y: 0.5, z: 0.16, layer: 2, fx: 3, fy: -4, fz: 3, r1: 1, r2: 1, delay: 0.3 };
      const t = smooth(p.delay, p.delay + 0.65, build), f = 1 - t;
      m.position.set(p.x + p.fx * f, p.y + p.fy * f, p.z + p.fz * f + st.ex * p.layer * 0.42);
      m.rotation.set(p.r1 * f, p.r2 * f, 0);
      m.scale.setScalar(lerp(0.6, 1, t));
    });
    shadow.current.material.opacity = build * 0.9;
  });

  return (
    <group ref={group}>
      <mesh ref={shadow} position={[0.35, -0.7, -1.3]} scale={[8, 6, 1]} renderOrder={-50}>
        <planeGeometry />
        <meshBasicMaterial map={softShadowTexture()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {parts.map((p, i) => (
        <mesh key={i} ref={(m) => (items.current[i] = m)} geometry={p.geo} castShadow receiveShadow>
          <meshPhysicalMaterial vertexColors color={p.color} roughness={p.color === DARK || p.color === COFFEE ? 0.62 : 0.34} specularIntensity={p.color === DARK || p.color === COFFEE ? 0.35 : 1} />
        </mesh>
      ))}
      <mesh ref={(m) => (items.current[orb] = m)} castShadow>
        <sphereGeometry args={[0.36, 48, 32]} />
        <meshPhysicalMaterial color={CERAMIC} roughness={0.25} />
      </mesh>
    </group>
  );
}
