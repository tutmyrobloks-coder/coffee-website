import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue } from '../story';
import { canvasTexture, seeded, softShadowTexture } from './utils';
import { saucerGeometry, stainable } from './spoon';
import Cubes from './Cubes';
import Spoon from './Spoon';
import { TableBits } from './Bits';

function woodTexture(low) {
  const S = low ? 1024 : 2048;
  return canvasTexture(S, S, (g, W) => {
    const r = seeded(5);
    g.fillStyle = '#3a1c0c';
    g.fillRect(0, 0, W, W);
    const plank = W / 5;
    for (let p = 0; p < 5; p++) {
      g.save();
      g.beginPath();
      g.rect(0, p * plank, W, plank);
      g.clip();
      g.fillStyle = `rgba(${128 + r() * 46},${66 + r() * 22},28,${0.12 + r() * 0.26})`;
      g.fillRect(0, p * plank, W, plank);
      const c = r() * plank, bend = 20 + r() * 40, off = r() * W;
      for (let i = 0; i < 90; i++) {
        const y = p * plank + (i / 90) * plank * 1.2 - 10, k = Math.exp(-(((y - p * plank - c) / (plank * 0.3)) ** 2));
        g.strokeStyle = r() > 0.4 ? `rgba(14,7,3,${0.06 + r() * 0.2})` : `rgba(160,108,66,${0.03 + r() * 0.08})`;
        g.lineWidth = 0.6 + r() * 2.6;
        g.beginPath();
        for (let x = 0; x <= W; x += 32) {
          const yy = y + Math.sin((x + off) / 190) * 6 + k * bend * Math.exp(-(((x - off) / (W * 0.16)) ** 2));
          x ? g.lineTo(x, yy) : g.moveTo(x, yy);
        }
        g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(8,3,1,.85)';
      g.fillRect(0, p * plank - 2, W, 4);
    }
    // rings left by earlier cups
    for (const [x, y, R] of [[0.3, 0.63, 0.062], [0.345, 0.69, 0.058], [0.69, 0.34, 0.06]]) {
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(12,4,1,${0.03 + r() * 0.09})`;
        g.lineWidth = 1 + r() * W * 0.004;
        const a = r() * 6;
        g.beginPath();
        g.arc(x * W + (r() - 0.5) * 4, y * W + (r() - 0.5) * 4, R * W + (r() - 0.5) * 6, a, a + 2 + r() * 4);
        g.stroke();
      }
    }
  }, { aniso: 16 });
}

export default function Table() {
  const root = useRef(), top = useRef();
  // On tall screens the table reaches further toward the viewer.
  const table = useRef({ k: 1 }).current;
  const wood = useMemo(() => woodTexture(live.low), []);
  const g = useMemo(() => ({ saucer: saucerGeometry(live.low ? 64 : 128), top: new THREE.CylinderGeometry(6.2, 6.2, 0.3, 128) }), []);
  const silver = useMemo(() => stainable(new THREE.MeshPhysicalMaterial({ color: '#fbf6ee', metalness: 1, roughness: 0.07 })), []);

  useFrame(({ scene, size }) => {
    const a = live.anchors.saucer;
    if (!a) return;
    root.current.visible = a.visible && live.s > 3.95;
    root.current.position.set(a.x, a.y, 0);
    root.current.scale.setScalar(a.k);
    root.current.rotation.x = cue.pitch;
    table.k = size.width / size.height < 0.8 ? 1.9 : 1;
    top.current.scale.set(table.k, 1, table.k);
    top.current.position.z = 6.2 * (table.k - 1);
    // The spoon gets its own, brighter reflections, and they slide along it as the cursor moves.
    if (silver.envMap !== scene.environment) { silver.envMap = scene.environment; silver.needsUpdate = true; }
    silver.envMapIntensity = 1.7 - 1.2 * live.stir.up;
    const up = live.stir.up; // raised over the cup it would mirror the dark table, so it catches the lamps instead
    silver.envMapRotation.set(live.pointer.sy * 0.25 + up * 1.6, live.pointer.sx * 0.9 + up * 1.2, 0);
    silver.metalness = 1 - 0.06 * up;
    silver.roughness = 0.07 + 0.09 * up;
  });

  return (
    <>
      <group ref={root}>
        <mesh ref={top} geometry={g.top} position-y={-0.15} receiveShadow>
          <meshPhysicalMaterial map={wood} roughness={0.5} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={5.2}>
          <planeGeometry />
          <meshBasicMaterial map={softShadowTexture()} color="#1c0a04" transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh geometry={g.saucer} castShadow receiveShadow>
          <meshPhysicalMaterial vertexColors color="#fffdf9" roughness={0.16} side={THREE.DoubleSide} />
        </mesh>
        <TableBits />
        <Spoon root={root} material={silver} />
      </group>
      <Cubes root={root} />
    </>
  );
}
