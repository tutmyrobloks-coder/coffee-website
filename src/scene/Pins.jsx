import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, damp } from '../story';
import { ramp, shade, softShadowTexture } from './utils';

const o = new THREE.Object3D(), plane = new THREE.Plane(), hit = new THREE.Vector3(), n = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const LOW = new THREE.Color('#4d1a07'), MID = new THREE.Color('#c9854a'), HIGH = new THREE.Color('#fffefa'), c = new THREE.Color();

// The track comes in from the left edge, turns round and leaves to the left again. The right side stays free for the cup.
const LEFT = -8.2, TURN = -1.2, INNER = 0.92, GAP = 0.27, FLOOR = -0.3, SPEED = 0.16;

function trayGeometry(outer) {
  const inner = INNER - 0.24, s = new THREE.Shape();
  s.moveTo(LEFT, outer);
  s.lineTo(TURN, outer);
  s.absarc(TURN, 0, outer, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(LEFT, -outer);
  s.lineTo(LEFT, -inner);
  s.lineTo(TURN, -inner);
  s.absarc(TURN, 0, inner, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(LEFT, inner);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 5, curveSegments: live.low ? 28 : 56 });
  return g.rotateX(-Math.PI / 2).translate(0, FLOOR - 0.16, 0);
}

// Ceramic pins travelling along a U-shaped track. The cursor presses them down, a click sends a wave through.
export default function Pins() {
  const group = useRef(), mesh = useRef();
  const { lanes, count, slots, geo, tray } = useMemo(() => {
    const gap = live.low ? 0.36 : GAP, rows = live.low ? 5 : 6;
    const list = [];
    let first = 0;
    for (let j = 0; j < rows; j++) {
      const r = INNER + j * gap, len = 2 * (TURN - LEFT) + Math.PI * r, num = Math.round(len / (gap * 1.1));
      list.push({ r, len, num, first, step: len / num, shift: (j % 2) * 0.5, turn: 0 });
      first += num;
    }
    const rad = gap * 0.46;
    const pts = [[0.0001, 0.5], [rad * 0.6, 0.5], [rad * 0.88, 0.47], [rad, 0.4], [rad, FLOOR]].map(([x, y]) => new THREE.Vector2(x, y));
    // nearest pins are drawn first, so hidden pixels are skipped
    const order = list.flatMap((l) => Array.from({ length: l.num }, (_, i) => [l.first + i, spot(l, (i + 0.5) * l.step).z])).sort((a, b) => b[1] - a[1]);
    const slot = new Uint16Array(first);
    order.forEach(([i], k) => (slot[i] = k));
    return {
      lanes: list, count: first, slots: slot,
      geo: shade(new THREE.LatheGeometry(pts.reverse(), live.low ? 8 : 12), (x, y) => ramp([0.4, 0.24, 0.15], [1, 1, 1], (y + 0.5) / 0.85)),
      tray: trayGeometry(INNER + (rows - 1) * gap + 0.24),
    };
  }, []);
  const tint = useMemo(() => new Float32Array(count * 3).fill(1), [count]);
  const heights = useMemo(() => new Float32Array(count), [count]);

  useFrame(({ camera }, delta) => {
    const a = live.anchors.interactive, g = group.current;
    if (!a) return;
    g.visible = a.visible;
    if (!a.visible) return;
    const dt = Math.min(delta, 0.04), t = live.time;
    g.position.set(a.x, a.y + 0.25 * a.k, -0.6);
    g.scale.setScalar(a.k);
    g.updateMatrixWorld();
    ndc.set(live.pointer.x, live.pointer.y);
    ray.setFromCamera(ndc, camera);
    n.set(0, 1, 0).transformDirection(g.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, g.position);
    let px = 99, pz = 99;
    if (ray.ray.intersectPlane(plane, hit)) { g.worldToLocal(hit); px = hit.x; pz = hit.z; }
    if (live.coarse && !live.touching) { px = -1.6 + Math.sin(t * 0.7) * 2; pz = Math.cos(t * 0.9) * 1.6; }
    for (const r of live.ripples) if (r.x === undefined) { r.x = px; r.z = pz; r.t = t; }
    live.ripples = live.ripples.filter((r) => t - r.t < 3.2);

    const m = mesh.current, travel = t * SPEED;
    for (const l of lanes) {
      const moved = travel / l.step + l.shift, whole = Math.floor(moved);
      // after one full step every pin takes the place, and the height, of the one ahead
      if (whole !== l.turn) {
        if (whole === l.turn + 1) heights.copyWithin(l.first + 1, l.first, l.first + l.num - 1);
        l.turn = whole;
      }
      for (let k = 0; k < l.num; k++) {
        const i = l.first + k, d0 = (k + moved - whole) * l.step, { x, z } = spot(l, d0);
        let h = 0.13 * Math.sin((d0 - l.r * 1.57) * 1.15 - t * 1.1) + 0.07 * Math.cos(z * 1.4 - t * 0.6);
        const d = Math.hypot(x - px, z - pz);
        if (d < 3) h += -0.78 * Math.exp(-d * d * 1.5) + 0.24 * Math.exp(-((d - 1.35) ** 2) * 4);
        for (const r of live.ripples) {
          const age = t - r.t, rd = Math.hypot(x - r.x, z - r.z);
          h += Math.exp(-((rd - age * 3) ** 2) * 3.5) * 0.55 * (1 - age / 3.2);
        }
        const y = (heights[i] = damp(heights[i], h, 8, dt));
        // the foot stays in the tray, only the head goes up and down
        const tall = Math.max(0.28, (y + 0.5 - FLOOR) / (0.5 - FLOOR));
        o.position.set(x, FLOOR * (1 - tall), z);
        o.scale.y = tall;
        o.updateMatrix();
        m.setMatrixAt(slots[i], o.matrix);
        const q = THREE.MathUtils.clamp((y + 0.62) / 0.85, 0, 1);
        if (q < 0.5) c.lerpColors(LOW, MID, q * 2);
        else c.lerpColors(MID, HIGH, Math.min(1, (q - 0.5) * 2.6));
        m.setColorAt(slots[i], c);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  });
  return (
    <group ref={group} rotation-x={0.82}>
      <mesh rotation-x={-Math.PI / 2} position={[TURN - 1.6, -1.2, 0.9]} scale={[13, 8, 1]} renderOrder={-50}>
        <planeGeometry />
        <meshBasicMaterial map={softShadowTexture()} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={mesh} args={[geo, null, count]} castShadow receiveShadow frustumCulled={false}>
        <instancedBufferAttribute attach="instanceColor" args={[tint, 3]} />
        <meshStandardMaterial vertexColors roughness={0.24} />
      </instancedMesh>
      <mesh geometry={tray} castShadow receiveShadow>
        <meshStandardMaterial color="#5a2a13" roughness={0.38} />
      </mesh>
    </group>
  );
}

const at = { x: 0, z: 0 };
// A point on a lane at a distance from its start: along the far side, round the bend, back along the near side.
function spot(l, d) {
  const straight = TURN - LEFT;
  if (d < straight) { at.x = LEFT + d; at.z = -l.r; }
  else if (d < straight + Math.PI * l.r) { const a = (d - straight) / l.r; at.x = TURN + Math.sin(a) * l.r; at.z = -Math.cos(a) * l.r; }
  else { at.x = TURN - (d - straight - Math.PI * l.r); at.z = l.r; }
  return at;
}
