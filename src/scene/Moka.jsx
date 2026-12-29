import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, damp } from '../story';
import { ramp, shade, softShadowTexture } from './utils';
import { makeSurface } from './coffee';

const p = new THREE.Vector3();
const V = (x, y) => new THREE.Vector2(x, y);
function facet(points, seg = 8) {
  const g = new THREE.LatheGeometry(points.map(([x, y]) => V(x, y)), seg, Math.PI / 8).toNonIndexed();
  g.computeVertexNormals();
  const ys = points.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
  return shade(g, (x, y) => ramp([0.72, 0.62, 0.54], [1, 1, 1], (y - lo) / (hi - lo + 0.001) + 0.12));
}

// An eight-sided stovetop pot, built part by part so it can be opened.
export default function Moka() {
  const group = useRef(), spin = useRef(), top = useRef(), lid = useRef(), funnel = useRef(), base = useRef(), shadow = useRef();
  const g = useMemo(() => {
    const handle = new THREE.Shape();
    handle.moveTo(0, 0);
    handle.lineTo(0.62, 0.1);
    handle.quadraticCurveTo(0.82, 0.08, 0.8, -0.14);
    handle.lineTo(0.62, -1.25);
    handle.quadraticCurveTo(0.58, -1.38, 0.47, -1.3);
    handle.lineTo(0.53, -0.34);
    handle.quadraticCurveTo(0.52, -0.2, 0.38, -0.2);
    handle.lineTo(0, -0.24);
    const spout = new THREE.BufferGeometry();
    const p = [[0.56, 0.62, 0.34], [0.56, 0.62, -0.34], [1.17, 1.13, 0], [0.8, 1.13, 0.4], [0.8, 1.13, -0.4]];
    const tri = [[0, 2, 3], [1, 4, 2], [0, 1, 2]];
    spout.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat().flatMap((i) => p[i]), 3));
    spout.computeVertexNormals();
    shade(spout, (x, y) => ramp([0.72, 0.62, 0.54], [1, 1, 1], (y - 0.5) / 0.6));
    return {
      boiler: facet([[0.001, 0], [0.86, 0], [0.92, 0.05], [0.93, 0.14], [0.7, 1.12], [0.7, 1.18]]),
      waterline: facet([[0.7, 1.18], [0.62, 1.18], [0.6, 0.5], [0.001, 0.5]]),
      collar: new THREE.LatheGeometry([V(0.6, 0), V(0.73, 0), V(0.75, 0.03), V(0.75, 0.2), V(0.73, 0.23), V(0.6, 0.23)], 64),
      thread: new THREE.LatheGeometry(Array.from({ length: 29 }, (_, i) => V(0.6 + (i % 4 < 2 ? 0.025 : 0), -0.02 - i * 0.008)), 48),
      upper: facet([[0.64, 0.23], [0.62, 0.34], [0.9, 1.16], [0.92, 1.2], [0.87, 1.2], [0.58, 0.36], [0.001, 0.36]]),
      column: shade(new THREE.LatheGeometry([V(0.16, 0.36), V(0.11, 0.95), V(0.075, 1.14), V(0.001, 1.14)], 24), () => [1, 1, 1]),
      lid: facet([[0.93, 0], [0.94, 0.05], [0.5, 0.2], [0.14, 0.27], [0.001, 0.27]]),
      lidUnder: facet([[0.001, 0.02], [0.93, 0]]),
      knob: new THREE.LatheGeometry([V(0.001, 0.54), V(0.1, 0.53), V(0.15, 0.46), V(0.13, 0.38), V(0.07, 0.3), V(0.08, 0.25)], 24),
      funnel: new THREE.LatheGeometry([V(0.07, -0.85), V(0.07, -0.25), V(0.52, -0.08), V(0.54, 0.2), V(0.58, 0.22)], 48),
      coffee: facet([[0.001, 0.98], [0.79, 0.98]]),
      grounds: new THREE.CircleGeometry(0.53, 40),
      handle: new THREE.ExtrudeGeometry(handle, { depth: 0.16, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 4, curveSegments: 10 }),
      spout,
    };
  }, []);
  const mat = useMemo(() => ({
    alu: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#fbf6ee', metalness: 0.72, roughness: 0.27, side: THREE.DoubleSide }),
    polished: new THREE.MeshStandardMaterial({ color: '#fffaf2', metalness: 0.85, roughness: 0.16, side: THREE.DoubleSide }),
    dark: new THREE.MeshPhysicalMaterial({ color: '#1d0e08', roughness: 0.36 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b98546', metalness: 1, roughness: 0.28 }),
    // the upper chamber is eight-sided, so the foam follows eight walls
    coffee: makeSurface({ head: '', edge: '.73-max(max(abs(vP.x),abs(vP.z)),max(abs(vP.x+vP.z),abs(vP.x-vP.z))*.7071)' }),
    grounds: new THREE.MeshStandardMaterial({ color: '#32170b', roughness: 1 }),
  }), []);
  const st = useRef({ open: 0 }).current;

  useFrame((_, delta) => {
    const a = live.anchors.spatial, m = live.moka;
    if (!a) return;
    group.current.visible = shadow.current.visible = a.visible;
    if (!a.visible) { live.mokaCoffee = null; return; }
    const dt = Math.min(delta, 0.04);
    m.vy *= Math.exp(-2.2 * dt);
    m.yaw += (m.vy + (live.reduced || m.held ? 0 : 0.22)) * dt;
    if (!m.held) m.pitch = damp(m.pitch, 0, 2, dt);
    st.open = damp(st.open, m.open, 5, dt);
    const e = st.open;
    group.current.position.set(a.x, a.y, 0);
    group.current.scale.setScalar(a.k * (1 - e * 0.24));
    spin.current.rotation.set(0.26 + e * 0.2 + m.pitch, m.yaw - a.y * 0.35, 0);
    lid.current.position.set(-0.93 - e * 0.06, 2.5 + e * 0.58, 0);
    lid.current.rotation.z = e * 1.35; // swings back on its hinge
    top.current.position.y = 1.16 + e * 0.52;
    mat.coffee.uniforms.uTime.value = live.time;
    mat.coffee.uniforms.uStir.value = e * 0.05;
    // steam rises from the coffee once the lid is up
    top.current.updateWorldMatrix(true, false);
    top.current.localToWorld(p.set(0, 0.98, 0));
    live.mokaCoffee = { x: p.x, y: p.y, z: p.z, k: group.current.scale.x, hot: e };
    funnel.current.position.y = 1.0 + e * 0.34;
    base.current.position.y = -e * 0.5;
    shadow.current.position.set(a.x + 0.3, a.y - 1.75 * a.k, -1.5);
    shadow.current.scale.set(5 * a.k, 2.2 * a.k, 1);
  });
  const M = (p) => <mesh castShadow receiveShadow {...p} />;
  return (
    <>
      <mesh ref={shadow} renderOrder={-50}>
        <planeGeometry />
        <meshBasicMaterial map={softShadowTexture()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group}>
        <group ref={spin}>
          <group position-y={-1.45}>
            <group ref={base}>
              {M({ geometry: g.boiler, material: mat.alu })}
              {M({ geometry: g.waterline, material: mat.alu })}
              <mesh material={mat.brass} position={[0.56, 0.72, 0.56]} rotation={[Math.PI / 2, 0, -Math.PI / 4]} castShadow>
                <cylinderGeometry args={[0.075, 0.09, 0.2, 6]} />
              </mesh>
            </group>
            <group ref={funnel}>
              {M({ geometry: g.funnel, material: mat.polished })}
              <mesh geometry={g.grounds} material={mat.grounds} rotation-x={-Math.PI / 2} position-y={0.17} />
            </group>
            <group ref={top}>
              {M({ geometry: g.collar, material: mat.polished })}
              {M({ geometry: g.thread, material: mat.polished })}
              {M({ geometry: g.upper, material: mat.alu })}
              {M({ geometry: g.column, material: mat.alu })}
              <mesh geometry={g.coffee} material={mat.coffee} />
              {M({ geometry: g.spout, material: mat.alu })}
              <mesh geometry={g.handle} material={mat.dark} position={[-0.82, 1.1, 0.08]} rotation-y={Math.PI} castShadow />
            </group>
            <group ref={lid}>
              <group position-x={0.93} rotation-y={0}>
                {M({ geometry: g.lid, material: mat.alu, 'position-y': -0.13 })}
                {M({ geometry: g.lidUnder, material: mat.alu, 'position-y': -0.13 })}
                {M({ geometry: g.knob, material: mat.dark, 'position-y': -0.13 })}
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
