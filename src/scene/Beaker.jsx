import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue, damp } from '../story';
import { pricing } from '../content';
import { FONT, canvasTexture, softShadowTexture } from './utils';
import { makeBody, makeSurface } from './coffee';

export const GLASS_H = 3.1;
const R = 0.98, Y0 = 0.1, USABLE = GLASS_H - 0.35;
const V = (x, y) => new THREE.Vector2(x, y);

export default function Beaker() {
  const group = useRef(), liquid = useRef(), top = useRef(), ring = useRef(), shadow = useRef();
  const st = useRef({ h: 0, v: 0 }).current;
  const g = useMemo(() => ({
    glass: new THREE.LatheGeometry([V(0.001, 0), V(R - 0.14, 0), V(R - 0.03, 0.04), V(R, 0.15), V(R, GLASS_H - 0.12), V(R + 0.03, GLASS_H - 0.04), V(R + 0.09, GLASS_H), V(R + 0.07, GLASS_H + 0.025), V(R - 0.02, GLASS_H - 0.05), V(R - 0.055, GLASS_H - 0.15), V(R - 0.055, 0.17), V(R - 0.15, 0.09), V(0.001, 0.09)], live.low ? 48 : 96),
    marks: new THREE.CylinderGeometry(R + 0.006, R + 0.006, USABLE, 48, 1, true, -0.95, 1.9),
    body: new THREE.CylinderGeometry(R - 0.065, R - 0.065, 1, 64, 1, true).translate(0, 0.5, 0),
  }), []);
  const marks = useMemo(() => canvasTexture(1024, 1516, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.fillStyle = c.strokeStyle = '#fffaf0';
    for (let i = 1; i < 40; i++) {
      const y = H * (1 - i / 40), major = i % 5 === 0;
      c.globalAlpha = major ? 0.95 : 0.7;
      c.fillRect(150, y, major ? 92 : 48, major ? 6 : 4);
    }
    c.globalAlpha = 1;
    for (const p of pricing) {
      const y = H * (1 - p.at);
      c.fillRect(150, y - 4, 210, 9);
      c.font = `700 expanded 74px ${FONT}`;
      c.textBaseline = 'top';
      c.fillText(p.mark, 262, y + 24);
    }
  }), []);
  const mats = useMemo(() => {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });
    glass.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);
        float spec=clamp(max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b)-.92,0.,1.);
        outgoingLight=mix(vec3(.66,.40,.20),outgoingLight,clamp(spec*1.6,0.,1.));
        diffuseColor.a=clamp(.012+fr*.5+spec*.55,0.,.92);
        #include <opaque_fragment>`);
    };
    const coffee = makeBody(1.9);
    const top = makeSurface({ head: '', edge: `${(R - 0.065).toFixed(3)}-rr` });
    top.uniforms.uMat.value.makeRotationX(-Math.PI / 2);
    // enamel marks: white against the coffee, brown against the empty glass
    const enamel = new THREE.MeshBasicMaterial({ map: marks, transparent: true, depthWrite: false, toneMapped: false });
    enamel.level = { value: 0 };
    enamel.onBeforeCompile = (s) => {
      s.uniforms.uLevel = enamel.level;
      s.fragmentShader = 'uniform float uLevel;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(1.,.95,.86),vec3(.13,.045,.018),smoothstep(-.004,.004,vMapUv.y-uLevel));');
    };
    return { glass, coffee, enamel, top };
  }, []);

  useFrame((_, delta) => {
    const a = live.anchors.beaker;
    if (!a) return;
    group.current.visible = shadow.current.visible = a.visible;
    if (!a.visible) return;
    const dt = Math.min(delta, 0.04), target = Math.max(0.002, live.level * live.pour.beaker);
    st.v += ((target - st.h) * 120 - st.v * 13) * dt;
    st.h = Math.max(0.002, st.h + st.v * dt);
    const h = st.h * USABLE, k = a.k;
    group.current.position.set(a.x, a.y - (GLASS_H / 2) * k, 0);
    group.current.scale.setScalar(k);
    group.current.rotation.y = damp(group.current.rotation.y, live.pointer.x * 0.12, 4, dt);
    liquid.current.scale.y = h;
    mats.enamel.level.value = Math.max(st.h, cue.drip > 0.55 ? 2 : 0);
    top.current.position.y = Y0 + h;
    top.current.rotation.x = -Math.PI / 2 + THREE.MathUtils.clamp(st.v * 0.05, -0.05, 0.05);
    ring.current.position.y = Y0 + h;
    ring.current.visible = live.pour.beaker > 0.06;
    a.top = group.current.position.y + (Y0 + h) * k;
    const hit = live.pour.landed && live.pour.target === 'beaker', u = mats.top.uniforms;
    u.uTime.value = live.time;
    u.uStir.value = damp(u.uStir.value, hit ? 0.7 : Math.min(0.3, Math.abs(st.v) * 0.4), hit ? 8 : 1.6, dt);
    if (hit) u.uHit.value.set(((live.hitX ?? a.x) - a.x) / k, 0);
    top.current.visible = liquid.current.visible = st.h > 0.004;
    live.beakerY = a.top;
    live.beakerRight = a.x + (R + 0.1) * k;
    shadow.current.position.set(a.x + 0.25, a.y - 1.62 * k, -1.2);
    shadow.current.scale.set(4.6 * k, 1.5 * k, 1);
  });
  return (
    <>
      <mesh ref={shadow} renderOrder={-50}>
        <planeGeometry />
        <meshBasicMaterial map={softShadowTexture()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group} rotation-x={0.12}>
        <group position-y={Y0}>
          <mesh ref={liquid} geometry={g.body} material={mats.coffee} />
          
        </group>
        <mesh ref={top} material={mats.top}>
          <circleGeometry args={[R - 0.065, 64]} />
        </mesh>
        <mesh geometry={g.marks} position-y={Y0 + USABLE / 2} material={mats.enamel} renderOrder={3} />
        <mesh geometry={g.glass} material={mats.glass} renderOrder={2} />
        <mesh ref={ring} rotation-x={Math.PI / 2} castShadow>
          <torusGeometry args={[R + 0.045, 0.034, 16, 96]} />
          <meshPhysicalMaterial color="#f7f1e7" roughness={0.25} />
        </mesh>
      </group>
    </>
  );
}
