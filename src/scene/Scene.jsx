import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { live, cue, seek, damp, buildTimeline, stepScroll } from '../story';
import { stepPour } from '../pour';
import { rectToWorld } from './utils';
import { AMBIENT } from './coffee';
import Backdrop from './Backdrop';
import Cup from './Cup';
import Stream from './Stream';
import Steam from './Steam';
import Beans from './Beans';
import Bits from './Bits';
import PageBuild from './PageBuild';
import Pins from './Pins';
import Moka from './Moka';
import Blob from './Blob';
import Beaker from './Beaker';
import Zoetrope from './Zoetrope';
import Table from './Table';

// How much room each object needs inside its DOM stage, in its own units.
const FIT = { web: [5.6, 4.1], interactive: [7.6, 0.1], spatial: [2.9, 3.5], blob: [2.7, 2.7], beaker: [2.3, 3.25], ring: [6.6, 3.7], saucer: [4.4, 2.6] };

// Runs first every frame: moves the story, then tells every object where its stage is.
function Rig() {
  const size = useThree((s) => s.size), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  const key = useRef(), sky = useRef(), stages = useRef([]);
  const portrait = size.width / size.height < 0.8;
  useMemo(() => buildTimeline(portrait), [portrait]);
  useEffect(() => {
    stages.current = [...document.querySelectorAll('[data-stage]')].map((el) => [el.dataset.stage, el]);
  }, []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), { viewport } = state, p = live.pointer;
    live.time += dt * (live.reduced ? 0.25 : 1);
    stepScroll(dt);
    seek(live.s);
    stepPour(dt);
    AMBIENT.value = cue.env * 0.75;
    const ox = p.sx, oy = p.sy;
    p.sx = damp(p.sx, p.x, 4, dt);
    p.sy = damp(p.sy, p.y, 4, dt);
    p.vx = (p.sx - ox) / dt;
    p.vy = (p.sy - oy) / dt;
    p.wx = p.x * viewport.width * 0.5;
    p.wy = p.y * viewport.height * 0.5;
    for (const [name, el] of stages.current) {
      const a = (live.anchors[name] ||= {});
      rectToWorld(el, size, viewport, a);
      const f = FIT[name];
      if (f) a.k = Math.min(a.w / f[0], a.h / f[1]);
    }
    if (live.anchors.interactive) live.anchors.interactive.k = Math.max(0.42, viewport.width / 11.4);
    if (import.meta.env.DEV) window.__scene = scene;
    key.current.intensity = cue.key;
    sky.current.intensity = cue.env * 0.5;
    scene.environmentIntensity = cue.env;
    camera.position.x = p.sx * 0.12;
    camera.position.y = p.sy * 0.08;
    camera.lookAt(0, 0, 0);
  });
  return (
    <>
      <directionalLight ref={key} position={[-4.5, 7, 7]} color="#fff8ee" castShadow={!live.low}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.045} shadow-radius={5}>
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 6, -6, 0.5, 22]} />
      </directionalLight>
      <hemisphereLight ref={sky} args={['#ffffff', '#e2a878', 0.6]} />
      <directionalLight position={[6, 1.5, -4]} intensity={1.6} color="#ffb877" />
    </>
  );
}

// Compile every material before the curtain lifts, so no section stutters on first view.
function Warmup({ onReady }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let alive = true;
    const withEverythingVisible = (fn) => {
      const hidden = [], culled = [];
      scene.traverse((o) => {
        if (!o.visible) { hidden.push(o); o.visible = true; }
        if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
      });
      const result = fn();
      hidden.forEach((o) => (o.visible = false));
      culled.forEach((o) => (o.frustumCulled = true));
      return result;
    };
    const finish = () => {
      if (!alive) return;
      withEverythingVisible(() => gl.render(scene, camera)); // uploads geometry, textures and shadow programs too
      requestAnimationFrame(() => requestAnimationFrame(() => alive && onReady()));
    };
    // two frames in, the environment map and instance colours exist
    const id = setTimeout(() => withEverythingVisible(() => gl.compileAsync(scene, camera)).then(finish, finish), 60);
    return () => { alive = false; clearTimeout(id); };
  }, []);
  return null;
}

export default function Scene({ onReady }) {
  const max = Math.min(window.devicePixelRatio || 1, live.low ? 1.25 : 2);
  const [dpr, setDpr] = useState(Math.min(max, 1.5));
  return (
    <Canvas className="canvas" dpr={dpr} shadows="percentage" camera={{ position: [0, 0, 12], fov: 28, near: 0.5, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1 }}
      style={{ pointerEvents: 'none' }} aria-hidden="true">
      <PerformanceMonitor flipflops={3} onDecline={() => setDpr((d) => Math.max(Math.min(1, max), d - 0.25))} onIncline={() => setDpr((d) => Math.min(max, d + 0.25))}>
        <Rig />
        <Backdrop />
        <Cup />
        <Stream />
        {/* two thin streams, like the double spout of an espresso machine */}
        <Stream source="refill" side={-1} />
        <Stream source="refill" side={1} />
        <Steam />
        <Steam from="moka" />
        <Beans />
        <Bits />
        <PageBuild />
        <Pins />
        <Moka />
        <Blob />
        <Beaker />
        <Zoetrope />
        <Table />
        <Environment resolution={256} frames={1}>
          <color attach="background" args={['#120a06']} />
          <Lightformer form="rect" intensity={5} color="#fff3e2" position={[-5, 3, 3]} rotation-y={Math.PI / 2.6} scale={[3, 7, 1]} />
          <Lightformer form="rect" intensity={2.4} color="#ffd6a6" position={[6, 1, 1]} rotation-y={-Math.PI / 2} scale={[1.2, 8, 1]} />
          <Lightformer form="rect" intensity={2.6} color="#fff8ee" position={[0, 7, 1]} rotation-x={Math.PI / 2} scale={[8, 5, 1]} />
          <Lightformer form="rect" intensity={1.1} color="#f0d9bb" position={[0, 0.5, 8]} rotation-y={Math.PI} scale={[12, 3, 1]} />
          <Lightformer form="rect" intensity={0.5} color="#8a5230" position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
        </Environment>
        <Warmup onReady={onReady} />
      </PerformanceMonitor>
    </Canvas>
  );
}
