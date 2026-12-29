import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue, smooth } from '../story';
import { NOISE } from './utils';

export default function Steam({ from = 'cup' }) {
  const moka = from === 'moka';
  const ref = useRef();
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uDay: { value: moka ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `#define OCT 4
      varying vec2 vUv; uniform float uT,uA,uDay; ${NOISE}
      void main(){ vec2 p=vUv; float bend=(fbm(vec2(p.y*1.6-uT*.16,uT*.05))-.5)*.75*p.y;
        float x=(p.x-.5+bend); float n=fbm(vec2(x*5.,p.y*1.9-uT*.24)+fbm(vec2(x*3.,p.y*2.-uT*.15))*1.3);
        float strand=smoothstep(.42,.78,n)*exp(-x*x*(26.-15.*p.y));
        float a=strand*smoothstep(0.,.14,p.y)*smoothstep(1.,.3,p.y)*uA;
        vec3 c=mix(vec3(.97,.90,.80),mix(vec3(.80,.66,.54),vec3(1.),smoothstep(.45,.85,n)),uDay); gl_FragColor=vec4(c,a*mix(.5,.72,uDay)); }`,
  }), []);
  useFrame(() => {
    const s = moka ? live.mokaCoffee : live.surface, m = ref.current;
    if (!s) { m.visible = false; return; }
    const hot = moka ? s.hot : Math.max((1 - smooth(0.02, 0.2, live.s)) * live.intro, smooth(5.2, 5.35, live.s) * smooth(0.6, 1.1, live.cupFill) * (live.refill.landed ? 0.3 : 1));
    m.visible = hot > 0.01;
    if (!m.visible) return;
    mat.uniforms.uT.value = live.time;
    mat.uniforms.uA.value = hot;
    const h = 2.5 * s.k;
    m.position.set(s.x, s.y + h * 0.48, s.z);
    m.scale.set(2.0 * s.k, h, 1);
  });
  return <mesh ref={ref} material={mat} renderOrder={10}><planeGeometry /></mesh>;
}
