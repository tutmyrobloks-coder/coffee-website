import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { live, clamp, smooth } from '../story';
import { contacts } from '../content';
import { FONT, canvasTexture, seeded } from './utils';
import { CUP_H } from './cupGeometry';

const FLIGHT = 0.78, GONE = 2.1, LAND = 0.55, FAR = -3.2;

const cubeFace = (text) => canvasTexture(256, 256, (g) => {
  const r = seeded(text.length * 31);
  g.fillStyle = '#fbf6ec';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.9})` : `rgba(190,160,124,${r() * 0.3})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4);
  }
  g.fillStyle = '#4a2210';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${text.length > 1 ? 118 : 148}px ${FONT}`;
  g.fillText(text, 128, 126);
});

const v = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), cup = new THREE.Vector3();
const inv = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

const SINK = 1.2; // seconds in the coffee before the link opens

// Click a cube and it jumps into the cup, sinks, dissolves, and a new one drops back in its place.
export default function Cubes({ root }) {
  const meshes = useRef([]);
  const faces = useMemo(() => contacts.map((c) => cubeFace(c.mark)), []);
  const geo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 3, 0.09), []);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), a = live.anchors.saucer, g = root.current;
    const show = !!a && g.visible && live.s > 4 && !!live.cupObject;
    meshes.current.forEach((m) => (m.visible = show));
    if (!show) { live.cubes.forEach((c) => { c.t = null; c.back = LAND; c.toss = false; }); return; }
    g.updateMatrixWorld();
    inv.copy(g.matrixWorld).invert();
    // Size follows the layout, but a cube always fits into the cup.
    const size = clamp((live.anchors.cube0.w * 0.5) / a.k, 0.34, 0.5);
    live.cupObject.getWorldPosition(cup).applyMatrix4(inv);
    const surface = cup.y - CUP_H * 0.575 + Math.max(live.cupFill, 0.35) * 1.15;
    eye.copy(camera.position).applyMatrix4(inv);

    live.cubes.forEach((c, i) => {
      // home: the point of the table under the button
      const home = live.anchors[`cube${i}`], m = meshes.current[i];
      dir.set(home.x, home.y, 0).applyMatrix4(inv).sub(eye);
      let far = (size / 2 - eye.y) / dir.y;
      if (dir.y > -1e-4 || eye.z + dir.z * far < FAR) far = (FAR - eye.z) / dir.z;
      v.copy(dir).multiplyScalar(far).add(eye);
      const yaw = (i - 1) * 0.34 + 0.25;
      let turn = 0, scale = 1;

      if (c.toss && live.s > 5.2) {
        c.toss = false;
        if (c.t == null) { c.t = 0; c.wet = c.told = false; }
      }
      if (c.t != null) {
        c.t += dt;
        const u = Math.min(1, c.t / FLIGHT), w = Math.max(0, c.t - FLIGHT), y0 = v.y;
        v.x += (cup.x + (i - 1) * 0.26 - v.x) * u;
        v.z += (cup.z + (i === 1 ? 0.2 : -0.05) - v.z) * u;
        v.y = y0 + (surface - y0) * u + 4 * 1.95 * u * (1 - u);
        turn = u * Math.PI * 2 + w * 0.5;
        if (u === 1) {
          if (!c.wet) { c.wet = true; live.splash = 1; }
          if (!c.told && w > SINK) { c.told = true; c.onDrop?.(); } // the link opens once the cube has gone under
          v.y += 0.12 * Math.exp(-3 * w) * Math.sin(9 * w) - size * 0.75 * smooth(0, 1.3, w);
          scale = 1 - smooth(0.7, 1.6, w);
          if (w > GONE) { c.t = null; c.back = 0; }
        }
      }
      if (c.t == null) {
        c.back = Math.min(LAND, (c.back ?? LAND) + dt);
        const r = c.back;
        v.y += r < 0.33 ? 0.9 * (1 - (r / 0.33) ** 2) : 0.12 * Math.sin((Math.PI * (r - 0.33)) / (LAND - 0.33));
        turn = 0;
        scale = smooth(0, 0.16, r);
      }
      m.position.copy(v).applyMatrix4(g.matrixWorld);
      q.setFromEuler(e.set(turn * 0.5, yaw + turn * 0.35, -turn));
      m.quaternion.copy(g.quaternion).multiply(q);
      m.scale.setScalar(Math.max(0.0001, size * a.k * scale));
      const away = c.t != null;
      if (away !== c.away) c.el?.classList.toggle('is-away', (c.away = away));
    });
  });

  return contacts.map((c, i) => (
    <mesh key={c.id} ref={(m) => (meshes.current[i] = m)} geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial map={faces[i]} bumpMap={faces[i]} bumpScale={1.2} roughness={0.85} />
    </mesh>
  ));
}
