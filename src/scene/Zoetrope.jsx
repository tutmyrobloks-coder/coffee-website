import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live, cue, damp, lerp, clamp } from '../story';
import { projects } from '../content';
import { NOISE } from './utils';

const N = projects.length;
export const STEP = (Math.PI * 2) / N;
const R = 3.35, H = 2.15, ARC = STEP * 0.9, DRIFT = 0.11;

// Six small artworks, one per demo project. uv is 0..1, `a` is hover/active energy.
const art = /* glsl */ `
#define OCT 3
varying vec2 vUv; uniform float uId,uTime,uOn,uDim,uFlow; uniform vec2 uMouse;
${NOISE}
float disc(vec2 p,float r){ return smoothstep(.006,-.006,length(p)-r); }
vec3 tide(vec2 p,float t){
  vec3 c=mix(vec3(.93,.80,.62),vec3(.80,.47,.27),smoothstep(-.1,.55,p.y+.05*sin(p.x)));
  c=mix(c,vec3(.98,.93,.82),disc(p-vec2(.38,.16),.17));
  for(float i=0.;i<9.;i++){ float y=.10-i*.075; float w=.02+.035*uOn; float e=y+w*sin(p.x*(3.+i*.7)+t*(.6+i*.13)+i*1.7)+w*.5*sin(p.x*9.-t+i);
    c=mix(c,mix(vec3(.62,.33,.19),vec3(.09,.05,.05),i/8.),smoothstep(.004,-.004,p.y-e)); }
  return c; }
vec3 kiln(vec2 p,float t){
  vec3 c=mix(vec3(.96,.80,.58),vec3(1.,.95,.83),p.y+.5);
  for(float i=0.;i<4.;i++){ vec2 q=p-vec2(-.6+i*.4,-.08); float h=.30+.10*sin(i*2.1+.6); float y=clamp((q.y+h)/(2.*h),0.,1.);
    float w=.125+.035*sin(y*5.+i*1.9)+.02*cos(y*11.+i); float m=smoothstep(.005,-.005,max(abs(q.x)-w,abs(q.y)-h));
    float nx=q.x/w; float turn=nx*1.2+uFlow*.5; float gl=fbm(vec2(turn*1.3+i*7.,q.y*5.+i)); float drip=smoothstep(.02,-.02,(.52+.25*sin(turn*3.+i)+(gl-.5)*.3)-y);
    vec3 clay=vec3(.70,.47,.33), g=i<1.?vec3(.16,.29,.28):i<2.?vec3(.88,.83,.72):i<3.?vec3(.33,.13,.07):vec3(.60,.62,.50);
    vec3 v=mix(clay,g*(.75+.5*gl),drip); v*=1.05-.75*nx*nx; v+=.35*smoothstep(.14,.0,abs(nx+.42))*drip;
    c=mix(c,c*.72,smoothstep(.16,.0,length((q+vec2(0.,h))*vec2(1.,5.)))*(1.-m)*.9); c=mix(c,v,m); }
  return c; }
vec3 bus(vec2 p,float t){
  vec3 c=mix(vec3(.05,.06,.12),vec3(.18,.10,.14),p.y+.5); float sp=uFlow*.25;
  for(float i=0.;i<4.;i++){ float z=1.+i*.8; float x=p.x*(3.2-i*.45)+sp*z*.5+i*13.; float id=floor(x); float hh=.02+.34*hash12(vec2(id,i))-i*.09; vec2 f=vec2(fract(x),p.y);
    float b=step(p.y,hh); vec3 bc=mix(vec3(.13,.09,.15),vec3(.03,.025,.04),i/3.); vec2 g=vec2(fract(x*5.),fract(p.y*17.)); float lit=step(.66,hash12(floor(vec2(x*5.,p.y*17.))+i*9.));
    bc+=vec3(1.,.66,.28)*lit*step(.3,g.x)*step(.35,g.y)*(.8-i*.16); c=mix(c,bc,b); }
  float rain=smoothstep(.985,1.,vnoise(vec2(p.x*70.+p.y*9.,p.y*2.5+t*5.))); c+=rain*.22;
  vec2 w=abs(p)-vec2(.79,.43); float fr=length(max(w,0.))+min(max(w.x,w.y),0.); c=mix(c,vec3(.52,.13,.07),smoothstep(-.05,-.045,fr)); 
  return c; }
vec3 half_(vec2 p,float t){
  vec3 c=vec3(1.,.93,.79); vec2 g=mat2(.87,-.5,.5,.87)*p*21.; vec2 id=floor(g), f=fract(g)-.5; vec2 wp=mat2(.87,.5,-.5,.87)*((id+.5)/21.);
  float v=.5+.5*sin(length(wp-vec2(-.25,.05))*11.-t*1.5)*cos(wp.x*3.); v=mix(v,1.,exp(-length(wp-uMouse)*5.)*uOn); 
  c=mix(c,vec3(.83,.24,.10),smoothstep(.05,-.05,length(f)-v*.62));
  vec2 f2=fract(g+.5)-.5; float v2=.5+.5*sin(wp.y*9.+t+wp.x*4.); c=mix(c,vec3(.12,.05,.04),smoothstep(.05,-.05,length(f2)-v2*.30)); return c; }
vec3 topo(vec2 p,float t){
  float n=fbm(p*2.2+vec2(t*.04,2.))+.35*exp(-length(p-uMouse)*4.)*uOn; float k=n*15.; float l=abs(fract(k)-.5)/fwidth(k); vec3 c=mix(vec3(.17,.23,.17),vec3(.72,.70,.52),smoothstep(.2,.8,n));
  float maj=step(.5,fract(floor(k)/5.+.01)*1.0)*.0+step(mod(floor(k),5.),.5); c=mix(vec3(.96,.92,.82),c,smoothstep(.6+maj*.9,1.4+maj*.9,l));
  float tr=abs(p.y-.16*sin(p.x*4.)-.06*sin(p.x*11.)); float dash=step(.4,fract(p.x*16.-t*.6)); c=mix(c,vec3(.86,.32,.12),smoothstep(.012,.007,tr)*dash); return c; }
float gear(vec2 p,float r,float n,float a){ float an=atan(p.y,p.x)+a; float te=smoothstep(-.35,.35,cos(an*n))*.032; return length(p)-r-te; }
vec3 orbit(vec2 p,float t){
  vec3 c=vec3(.10,.065,.05)+.05*(p.y+.5); float s=uFlow*.3;
  vec3 G[3]; G[0]=vec3(-.30,-.02,.30); G[1]=vec3(.245,.14,.20); G[2]=vec3(.52,-.235,.215);
  for(int i=0;i<3;i++){ vec2 q=p-G[i].xy; float r=G[i].z; float n=floor(r*100.+.5)*.8; float d=gear(q,r,n,(i==1?-1.:1.)*s*.3/r+float(i)*.12);
    float an=atan(q.y,q.x)+(i==1?-1.:1.)*s*.3/r; float spoke=max(length(q)-r*.78,-(length(q)-r*.3)); spoke=max(spoke,-(abs(sin(an*2.5))*length(q)-.025)); d=max(d,-spoke);
    vec3 m=i==0?vec3(.80,.57,.30):i==1?vec3(.78,.74,.68):vec3(.62,.34,.20); m*=.72+.4*sin(atan(q.y,q.x)*2.+1.)+.12*sin(length(q)*260.);
    c=mix(c,c*.45,smoothstep(.03,-.01,d-.01)); c=mix(c,m,smoothstep(.004,-.004,d)); c=mix(c,vec3(.55,.07,.06),disc(q,.032)); }
  return c; }
void main(){
  vec2 p=(vUv-.5)*vec2(1.68,1.); float t=uTime; vec3 c;
  if(uId<.5) c=tide(p,t); else if(uId<1.5) c=kiln(p,t); else if(uId<2.5) c=bus(p,t); else if(uId<3.5) c=half_(p,t); else if(uId<4.5) c=topo(p,t); else c=orbit(p,t);
  if(!gl_FrontFacing) c=vec3(.10,.048,.027)+.03*vnoise(vUv*vec2(60.,4.));
  // the drum curves away from the light
  c*=1.04-.3*pow(abs(vUv.x-.5)*2.,2.2)-.10*(1.-vUv.y);
  c*=mix(vec3(.62,.47,.36),vec3(1.),uDim);
  gl_FragColor=vec4(c,1.);
}`;

export default function Zoetrope() {
  const root = useRef(), wheel = useRef(), panels = useRef([]);
  const st = useRef({ rot: 0, v: 0, on: Array(N).fill(0), focus: 0, to: null, from: 0, held: false }).current;
  const geo = useMemo(() => new THREE.CylinderGeometry(R, R, H, 40, 1, true, -ARC / 2, ARC), []);
  const mats = useMemo(() => projects.map((_, i) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, toneMapped: false, fragmentShader: art,
    uniforms: { uId: { value: i }, uTime: { value: 0 }, uOn: { value: 0 }, uDim: { value: 1 }, uFlow: { value: i * 10 }, uMouse: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  })), []);

  useFrame((_, delta) => {
    const a = live.anchors.ring, r = live.ring;
    if (!a) return;
    root.current.visible = a.visible;
    if (!a.visible) { st.seen = false; return; }
    const dt = Math.min(delta, 0.04);
    // Scroll turns the wheel evenly, a drag spins it freely, and left alone it keeps drifting. It never snaps or waits.
    const scrolled = -cue.ring * (N - 1) * STEP;
    if (live.jumped || !st.seen) { r.offset = r.vel = r.turn = st.v = 0; st.to = null; st.rot = scrolled; live.jumped = false; st.seen = true; }
    if (r.drag) { st.to = null; st.held = true; }
    else if (st.held) { st.held = false; r.vel = clamp(st.v, -5, 5); }
    // the arrows and the closer look bring one picture to the front
    if (r.turn) { st.to = (Math.round((st.to ?? st.rot) / STEP) - r.turn) * STEP; r.turn = 0; }
    if (r.focus && st.to === null && !r.drag) st.to = Math.round(st.rot / STEP) * STEP;
    if (!r.focus && st.to !== null && (Math.abs(st.to - st.rot) < 0.01 || Math.abs(scrolled - st.from) > 0.15)) st.to = null;
    if (st.to === null) st.from = scrolled;
    else { r.offset = st.to - scrolled; r.vel = 0; }
    if (!r.drag && st.to === null) {
      r.vel = damp(r.vel, live.reduced || live.s < 3.8 ? 0 : -DRIFT, 1.1, dt);
      r.offset += r.vel * dt;
    }
    const goal = scrolled + r.offset;
    if (r.drag) { const p = st.rot; st.rot = damp(st.rot, goal, 22, dt); st.v = damp(st.v, (st.rot - p) / dt, 14, dt); }
    else {
      const w = 5.2;
      // follows the goal and its own speed, so letting go of the wheel does not make it hesitate
      st.v += ((goal - st.rot) * w * w - (st.v - r.vel) * 2 * w) * dt;
      st.v = clamp(st.v, -5, 5);
      st.rot += st.v * dt;
    }
    r.rot = st.rot;
    const enter = clamp(-a.y / 7);
    wheel.current.rotation.y = st.rot - enter * 2.4;
    root.current.position.set(a.x, a.y, -1.6 * a.k);
    root.current.scale.setScalar(a.k);
    root.current.rotation.x = 0.2 + live.pointer.sy * -0.03;
    root.current.rotation.z = -0.045;
    const front = (((Math.round(-st.rot / STEP) % N) + N) % N);
    if (front !== r.active) { r.active = front; r.onActive?.(front); }
    st.focus = damp(st.focus, r.focus, 5, dt);
    panels.current.forEach((m, i) => {
      const on = i === front ? 1 : 0;
      st.on[i] = damp(st.on[i], on, 5, dt);
      const push = st.on[i] * (0.16 + st.focus * 1.35), ang = i * STEP;
      m.position.set(Math.sin(ang) * push, st.on[i] * st.focus * 0.55, Math.cos(ang) * push);
      m.scale.setScalar(1 + st.on[i] * st.focus * 0.1);
      const u = mats[i].uniforms;
      u.uTime.value = live.time + i * 10;
      u.uOn.value = st.on[i] * (r.hover ? 1 : 0.35);
      u.uFlow.value += dt * (live.reduced ? 0.25 : 1) * (1 + 0.6 * u.uOn.value);
      u.uDim.value = lerp(0.45 - st.focus * 0.4, 1, st.on[i]);
      u.uMouse.value.set((live.pointer.wx - a.x) / (2.3 * a.k), (live.pointer.wy - a.y + 0.5) / (2.3 * a.k));
    });
  });

  return (
    <group ref={root}>
      <group ref={wheel}>
        {projects.map((_, i) => (
          <group key={i} ref={(m) => (panels.current[i] = m)}>
            <mesh geometry={geo} material={mats[i]} rotation-y={i * STEP} />
          </group>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position-y={s * (H / 2 + 0.07)} rotation-x={Math.PI / 2} castShadow receiveShadow>
            <torusGeometry args={[R, 0.045, 12, 120]} />
            <meshPhysicalMaterial color="#f4ede2" roughness={0.28} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
