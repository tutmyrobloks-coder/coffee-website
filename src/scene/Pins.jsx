import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, damp } from '../story';
import { ramp, shade } from './utils';

const o = new THREE.Object3D(), plane = new THREE.Plane(), hit = new THREE.Vector3(), n = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const LOW = new THREE.Color('#4d1a07'), MID = new THREE.Color('#c9854a'), HIGH = new THREE.Color('#fffefa'), c = new THREE.Color();

// A bed of ceramic pins. The cursor presses them down, a click sends a wave through.
export default function Pins() {
  const group = useRef(), mesh = useRef();
  const COLS = live.low ? 26 : 42, ROWS = live.low ? 16 : 25, STEP = live.low ? 0.4 : 0.3;
  const count = COLS * ROWS;
  const geo = useMemo(() => {
    const r = STEP * 0.42;
    const pts = [[0.0001, 0.5], [r * 0.6, 0.5], [r * 0.88, 0.47], [r, 0.4], [r, -1.4]].map(([x, y]) => new THREE.Vector2(x, y));
    return shade(new THREE.LatheGeometry(pts.reverse(), live.low ? 8 : 12), (x, y) => ramp([0.4, 0.24, 0.15], [1, 1, 1], (y + 0.5) / 0.85));
  }, [STEP]);
  const tint = useMemo(() => new Float32Array(count * 3).fill(1), [count]);
  const heights = useMemo(() => new Float32Array(count), [count]);

  useFrame(({ camera }, delta) => {
    const a = live.anchors.interactive, g = group.current;
    if (!a) return;
    g.visible = a.visible;
    if (!a.visible) return;
    const dt = Math.min(delta, 0.04), t = live.time;
    g.position.set(a.x, a.y, -0.6);
    g.scale.setScalar(a.k);
    g.updateMatrixWorld();
    ndc.set(live.pointer.x, live.pointer.y);
    ray.setFromCamera(ndc, camera);
    n.set(0, 1, 0).transformDirection(g.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, g.position);
    let px = 99, pz = 99;
    if (ray.ray.intersectPlane(plane, hit)) { g.worldToLocal(hit); px = hit.x; pz = hit.z; }
    if (live.coarse && !live.touching) { px = Math.sin(t * 0.7) * 2.4; pz = Math.cos(t * 0.9) * 1.1; }
    for (const r of live.ripples) if (r.x === undefined) { r.x = px; r.z = pz; r.t = t; }
    live.ripples = live.ripples.filter((r) => t - r.t < 3.2);

    let i = 0;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++, i++) {
      const x = (col - (COLS - 1) / 2 + (row % 2) * 0.5) * STEP, z = (row - ROWS * 0.42) * STEP * 0.88;
      let h = 0.1 * Math.sin(x * 0.9 + t * 0.8) + 0.08 * Math.cos(z * 1.4 - t * 0.6);
      const d = Math.hypot(x - px, z - pz);
      h += -0.85 * Math.exp(-d * d * 1.5) + 0.26 * Math.exp(-((d - 1.35) ** 2) * 4);
      for (const r of live.ripples) {
        const age = t - r.t, rd = Math.hypot(x - r.x, z - r.z);
        h += Math.exp(-((rd - age * 3) ** 2) * 3.5) * 0.62 * (1 - age / 3.2);
      }
      heights[i] = damp(heights[i], h, 9, dt);
      const y = heights[i];
      o.position.set(x, y, z);
      o.updateMatrix();
      mesh.current.setMatrixAt(count - 1 - i, o.matrix); // nearest row first, so hidden pixels are skipped
      const k = THREE.MathUtils.clamp((y + 0.62) / 0.85, 0, 1);
      if (k < 0.5) c.lerpColors(LOW, MID, k * 2);
      else c.lerpColors(MID, HIGH, Math.min(1, (k - 0.5) * 2.6));
      mesh.current.setColorAt(count - 1 - i, c);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <group ref={group} rotation-x={0.82}>
      <instancedMesh ref={mesh} args={[geo, null, count]} castShadow receiveShadow frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[tint, 3]} />
        <meshStandardMaterial vertexColors roughness={0.24} />
      </instancedMesh>
    </group>
  );
}
