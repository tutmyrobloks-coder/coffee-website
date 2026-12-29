import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue, lerp, damp, clamp, smooth } from '../story';
import { FONT, canvasTexture, seeded } from './utils';
import { makeSurface } from './coffee';
import { bodyGeometry, footGeometry, handleGeometry, innerProfile, PROFILE_N, CUP_H, CUP_R } from './cupGeometry';

function printTexture(low) {
  const w = low ? 1024 : 2048;
  return canvasTexture(w, Math.round(w * 0.482), (g, W, H) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    // iron specks in the clay
    const r = seeded(7);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = `rgba(120,84,56,${0.05 + r() * 0.2})`;
      g.beginPath();
      g.arc(r() * W, r() * H, (0.4 + r() * 1.3) * (W / 2048), 0, 7);
      g.fill();
    }
    g.fillStyle = '#210d05';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `800 expanded 100px ${FONT}`;
    const fit = (W * 0.55) / g.measureText('dwdimk').width;
    g.font = `800 expanded ${100 * fit}px ${FONT}`;
    g.fillText('dwdimk', W / 2, H * 0.535);
  }, { aniso: 16 });
}

const up = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), lipL = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);

export default function Cup() {
  const outer = useRef(), inner = useRef(), liquid = useRef();
  const seg = live.low ? 72 : 128;
  const geo = useMemo(() => ({ body: bodyGeometry(seg), foot: footGeometry(seg), handle: handleGeometry(live.low ? 32 : 56, live.low ? 14 : 22) }), [seg]);
  const print = useMemo(() => {
    const t = printTexture(live.low);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = 2;
    t.offset.x = 0.5;
    return t;
  }, []);

  // Coffee: a plane that stays level in the world and is trimmed by the cup's inner wall in the shader.
  const coffee = useMemo(() => makeSurface({
    head: `uniform float uR[${PROFILE_N}];
      float wall(float y){ float f=clamp((y-.14)/${(CUP_H - 0.14).toFixed(3)},0.,1.)*${(PROFILE_N - 1).toFixed(1)}; int i=int(min(floor(f),${(PROFILE_N - 2).toFixed(1)})); return mix(uR[i],uR[i+1],f-float(i)); }`,
    edge: 'wall(vP.y)-rr',
    cut: `if(edge<-.03+fwidth(rr)*.9||vP.y<.14||vP.y>${(CUP_H - 0.012).toFixed(3)}) discard;`,
  }, { uR: { value: innerProfile } }), []);

  const slosh = useRef({ x: 0, z: 0, vx: 0, vz: 0, px: 0, py: 0, stir: 0, tiltX: 0, tiltZ: 0 }).current;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.04), t = live.time;
    const { viewport } = state;
    const unit = Math.min(1, viewport.width / 5.3);
    let x = cue.x * viewport.width * 0.5, y = cue.y * viewport.height * 0.5, k = cue.scale * unit;
    const dock = (name, w, ox, oy, os) => {
      const a = live.anchors[name];
      if (!a || w <= 0) return;
      x = lerp(x, a.x + ox * a.k, w);
      y = lerp(y, a.y + oy * a.k, w);
      k = lerp(k, os * a.k, w);
    };
    dock('blob', cue.dockBlob, 1.05, 1.98, 0.6);
    dock('beaker', cue.dockBeaker, 1.02, 2.62, 0.72);
    dock('ring', cue.dockRing, 0, 0.5, 1.02);
    dock('saucer', cue.dockSaucer, 0, 0.88, 1.15);

    // Between the blob, the glass and the wheel the cup glides instead of dropping: a shallow arc with some weight to it.
    y += (Math.sin(Math.PI * cue.dockBeaker) * 0.28 + Math.sin(Math.PI * cue.dockRing) * 0.34) * k;
    const soft = smooth(2.8, 2.86, live.s) * (1 - smooth(5.1, 5.24, live.s)), pour = smooth(2.66, 2.72, live.s) * (1 - smooth(2.8, 2.84, live.s)) + smooth(5.1, 5.24, live.s), rate = lerp(lerp(15, 45, pour), 10, soft);
    if (slosh.gx === undefined || live.reduced) { slosh.gx = x; slosh.gy = y; slosh.gk = k; }
    x = slosh.gx = damp(slosh.gx, x, rate, dt);
    y = slosh.gy = damp(slosh.gy, y, rate, dt);
    k = slosh.gk = damp(slosh.gk, k, rate, dt);

    // However fast the page moves, the cup never leaves the screen.
    const inView = 1 - smooth(4.98, 5.15, live.s), near = (12 - cue.z) / 12, mx = (viewport.width / 2) * near - 1.6 * k, my = (viewport.height / 2) * near - 0.98 * k;
    x = lerp(x, clamp(x, -mx, mx), inView);
    y = lerp(y, clamp(y, -my, my), inView);

    // arriving from the wheel it swings out to the right, clear of the project's name
    x += Math.sin(Math.PI * cue.dockSaucer) * 1.3 * k;
    const air = 1 - cue.dockSaucer;
    const calm = live.reduced ? 0 : air * (1 - 0.7 * Math.max(cue.dockBeaker - cue.dockRing, 0));
    y += Math.sin(t * 0.9) * 0.05 * calm + (1 - live.intro) * viewport.height * 0.9;

    // The cup leans toward the cursor; the coffee inside lags behind.
    const p = live.pointer, lean = lerp(0.35, 1, 1 - smooth(0, 0.3, live.s)) * air * (1 - 0.85 * live.pour.w);
    slosh.tiltX = damp(slosh.tiltX, p.y * -0.14 * lean, 5, dt);
    slosh.tiltZ = damp(slosh.tiltZ, p.x * -0.12 * lean, 5, dt);
    const g = outer.current, c = inner.current;
    g.position.set(x, y, cue.z - 1.6 * (live.anchors.ring?.k ?? 0) * smooth(0.6, 1, cue.dockRing) * (1 - cue.dockSaucer));
    g.scale.setScalar(k);
    const turn = (name, v) => (slosh[name] = slosh[name] === undefined || live.reduced ? v : damp(slosh[name], v, 14, dt));
    g.rotation.x = turn('rx', cue.pitch);
    c.rotation.set(
      turn('tx', cue.tiltX) + slosh.tiltX + Math.sin(t * 0.7) * 0.025 * calm + (1 - live.intro) * 0.5,
      turn('ty', cue.spin) + p.sx * 0.28 * lean + live.spin.a + (1 - live.intro) * -2.4,
      turn('tz', cue.tiltZ * (1 - live.pour.w) + live.pour.tilt) + slosh.tiltZ + Math.cos(t * 0.8) * 0.02 * calm,
      'ZXY',
    );

    // Slosh spring, fed by the cup's own movement.
    const ax = clamp((x - slosh.px) / dt, -9, 9), ay = clamp((y - slosh.py) / dt, -9, 9);
    slosh.px = x; slosh.py = y;
    slosh.vx += (-slosh.x * 70 - slosh.vx * 3.2 + ax * 1.6 + p.vx * 1.3) * dt;
    slosh.vz += (-slosh.z * 70 - slosh.vz * 3.2 + ay * 1.0 + p.vy * 1.3) * dt;
    slosh.x = clamp(slosh.x + slosh.vx * dt, -0.16, 0.16);
    slosh.z = clamp(slosh.z + slosh.vz * dt, -0.16, 0.16);
    if (live.stir.speed) { slosh.vx += live.stir.x * live.stir.speed * 0.5 * dt; slosh.vz += live.stir.z * live.stir.speed * 0.5 * dt; } // the coffee leans after the spoon
    const pouring = live.pour.landed ? 0.06 : 0;
    const refilling = live.refill.landed ? 0.6 : 0;
    // stirring: the coffee picks up the spoon's speed and keeps turning for a while after it
    const sr = live.stir, su = coffee.uniforms;
    slosh.whirl = damp(slosh.whirl || 0, sr.speed * 0.8, sr.speed ? 1.8 : 0.7, dt);
    su.uSwirl.value = (su.uSwirl.value + slosh.whirl * dt) % (Math.PI * 2);
    su.uTwist.value = slosh.whirl * 0.42;
    if (sr.wet) su.uHit.value.set(sr.x, sr.z);
    else su.uHit.value.multiplyScalar(Math.exp(-3 * dt));
    slosh.stir = damp(slosh.stir, clamp(Math.abs(slosh.x) * 3 + pouring + refilling + Math.min(0.35, sr.speed * 0.05) + live.splash), 5, dt);
    live.splash = damp(live.splash, 0, 2.5, dt);

    q.setFromEuler(c.rotation).invert();
    up.set(slosh.x, 1, slosh.z).normalize().applyQuaternion(q);
    const horiz = Math.hypot(up.x, up.z);
    if (horiz > 1e-4) lipL.set((-up.x / horiz) * CUP_R * 0.965, CUP_H - 0.01, (-up.z / horiz) * CUP_R * 0.965);
    const lipH = CUP_H * up.y - CUP_R * 0.965 * horiz;
    const fill = live.cupFill;
    const level = Math.min(fill * up.y, lipH + 0.01);

    const l = liquid.current;
    l.position.copy(up).multiplyScalar(level);
    l.quaternion.setFromUnitVectors(Z, up);
    l.updateMatrix();
    coffee.uniforms.uMat.value.copy(l.matrix);
    coffee.uniforms.uTime.value = t;
    coffee.uniforms.uStir.value = slosh.stir;
    // no foam where the coffee thins out over the lip
    coffee.uniforms.uFresh.value = 1 - smooth(0.25, 0.7, live.pour.w);

    g.updateMatrixWorld();
    v.set(lipL.x, lipL.y - CUP_H / 2, lipL.z).applyMatrix4(c.matrixWorld);
    Object.assign(live.lip, { x: v.x, y: v.y, z: v.z, k, dx: live.pour.w > 0.3 || cue.tiltZ + slosh.tiltZ >= 0 ? -1 : 1 });
    v.copy(up).multiplyScalar(level / Math.max(up.y, 0.3) * up.y);
    v.y -= CUP_H / 2;
    v.applyMatrix4(c.matrixWorld);
    Object.assign(live.surface, { x: v.x, y: v.y, z: v.z, k });
    live.cupPos = g.position;

    // Dragging spins the cup. It always comes to rest with the handle on the right, away from the lip it pours over.
    const sp = live.spin, home = Math.round(sp.a / (Math.PI * 2)) * Math.PI * 2;
    if (live.pour.w > 0.02) {
      sp.v = 0;
      sp.a = damp(sp.a, home, 3 + live.pour.w * 9, dt);
    } else {
      sp.v *= Math.exp(-1.4 * dt);
      sp.a += sp.v * dt;
      if (!sp.held && Math.abs(sp.v) < 1.6) sp.a = damp(sp.a, home, 2.2, dt);
    }
    live.cupObject = c;
  });

  const glaze = { color: '#fffdf9', roughness: 0.15, vertexColors: true };
  return (
    <group ref={outer}>
      <group ref={inner}>
        <group position-y={-CUP_H / 2}>
          <mesh geometry={geo.body} castShadow receiveShadow>
            <meshPhysicalMaterial {...glaze} map={print} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={geo.handle} castShadow receiveShadow>
            <meshPhysicalMaterial {...glaze} />
          </mesh>
          <mesh geometry={geo.foot} castShadow>
            <meshStandardMaterial color="#d9a676" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={liquid} material={coffee} receiveShadow>
            <circleGeometry args={[2.4, 6]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
