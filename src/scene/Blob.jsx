import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, damp } from '../story';
import { softShadowTexture } from './utils';
import { makeBody } from './coffee';

export const SHAPES = 5;

// Coffee without a cup. Each shape is a radius function on the sphere, so any two can melt into each other.
const vert = /* glsl */ `
uniform float uT,uA,uB,uMix,uPoke,uAmp; uniform vec3 uDir;
float shape(vec3 d,float k){
  if(k<.5) return 1.;
  if(k<1.5){ vec3 a=pow(abs(d),vec3(9.)); return .86/pow(a.x+a.y+a.z,1./9.); }
  if(k<2.5){ float a=atan(d.y,d.x); float r=1.+.26*cos(a*5.)*(1.-d.z*d.z); return r*mix(.62,1.12,sqrt(1.-d.z*d.z)); }
  if(k<3.5){ float a=acos(clamp(d.y,-1.,1.)); return .82+.62*exp(-a*a*5.5)+.05*cos(a*2.); }
  float a=atan(d.y,d.x), xy=sqrt(1.-d.z*d.z); float x=abs(atan(d.x,d.y))/3.1416;
  return mix(.55,(.62+.62*pow(x<.5?x*1.25+.38:1.02-(x-.5)*.42,1.3)-.55*exp(-x*x*70.)*.9),xy*xy);
}
vec3 disp(vec3 d){
  float r=mix(shape(d,uA),shape(d,uB),uMix);
  float melt=sin(uMix*3.1416);
  r+=uAmp*(1.+melt*4.)*(sin(d.x*3.+uT*1.1+d.y*2.)*sin(d.y*3.4-uT*.8)+.6*sin(d.z*4.+uT*1.3+d.x*3.));
  float f=max(dot(d,uDir),0.);
  r+=-uPoke*.42*pow(f,9.)+uPoke*.10*pow(f,2.5);
  return d*r;
}`;

export default function Blob() {
  const ref = useRef(), shadow = useRef();
  const mat = useMemo(() => {
    const m = makeBody(2.2);
    m.uniforms = { uT: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uMix: { value: 1 }, uPoke: { value: 0 }, uAmp: { value: 0.05 }, uDir: { value: new THREE.Vector3(0, 0, 1) } };
    const body = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      body(s);
      Object.assign(s.uniforms, m.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${vert}`)
        .replace('#include <beginnormal_vertex>', `
          vec3 dN=normalize(position);
          vec3 tg=normalize(abs(dN.y)<.95?cross(dN,vec3(0,1,0)):cross(dN,vec3(1,0,0))), bt=cross(dN,tg);
          vec3 p0=disp(dN), p1=disp(normalize(dN+tg*.02)), p2=disp(normalize(dN+bt*.02));
          vec3 objectNormal=normalize(cross(p1-p0,p2-p0)); if(dot(objectNormal,dN)<0.) objectNormal=-objectNormal;`)
        .replace('#include <begin_vertex>', 'vec3 transformed=p0;');
    };
    return m;
  }, []);

  useFrame((_, delta) => {
    const a = live.anchors.blob, sh = live.shape, dt = Math.min(delta, 0.04);
    if (!a) return;
    ref.current.visible = shadow.current.visible = a.visible;
    if (!a.visible) return;
    sh.mix = Math.min(1, sh.mix + dt / 1.1);
    const u = mat.uniforms, e = sh.mix * sh.mix * (3 - 2 * sh.mix);
    u.uT.value = live.time;
    u.uA.value = sh.from; u.uB.value = sh.to; u.uMix.value = e;
    const near = live.coarse ? 0 : Math.max(0, 1 - Math.hypot(live.pointer.wx - a.x, live.pointer.wy - a.y) / (1.9 * a.k));
    sh.poke = damp(sh.poke, near, 6, dt);
    u.uPoke.value = sh.poke;
    const g = ref.current;
    g.position.set(a.x, a.y, 0);
    const k = a.k * (0.84 + 0.16 * live.pour.blob); // it grows by what is poured in
    g.scale.setScalar(k);
    g.rotation.y = sh.to === 0 ? 0 : Math.sin(live.time * 0.5) * 0.5;
    g.rotation.x = sh.to === 1 ? 0.5 : 0.12;
    u.uDir.value.set((live.pointer.wx - a.x) / a.k, (live.pointer.wy - a.y) / a.k, 1).normalize();
    u.uDir.value.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -g.rotation.y);
    a.top = a.y + 0.85 * k;
    shadow.current.position.set(a.x + 0.2, a.y - 1.45 * a.k, -1.4);
    shadow.current.scale.set(4.4 * a.k, 1.9 * a.k, 1);
  });
  return (
    <>
      <mesh ref={shadow} renderOrder={-50}>
        <planeGeometry />
        <meshBasicMaterial map={softShadowTexture()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ref} material={mat}>
        <icosahedronGeometry args={[1, live.low ? 24 : 48]} />
      </mesh>
    </>
  );
}
