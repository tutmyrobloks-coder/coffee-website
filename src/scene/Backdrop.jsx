import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { live, cue } from '../story';
import { NOISE } from './utils';

/*
  The room the cup travels through, painted by one full-screen shader:
  coffee rises, milk blooms inside it, espresso runs down over the milk, the lights go low.
  Before the coffee rises it is transparent, so the hero headline shows from behind the canvas.
*/
const frag = /* glsl */ `
#define OCT ${'${OCT}'}
varying vec2 vUv;
uniform float uTime,uAspect,uRise,uMilk,uDrip,uDusk; uniform vec2 uCup,uPool;
${NOISE}
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
void main(){
  vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y-.5);
  vec4 col=vec4(0.);
  float px=fwidth(p.y)*1.2;

  if(uRise>0. && uMilk<1. && uDrip<1.){
    float agit=sin(uRise*3.1416);
    float e=mix(-.62,.66,uRise);
    e+=(sin(p.x*3.1+uTime*.9)*.022+sin(p.x*6.7-uTime*1.3)*.011)*(.4+agit);
    e+=(vnoise(vec2(p.x*2.2,uTime*.35))-.5)*.16*agit;
    e+=.10*agit*exp(-pow((p.x-uCup.x+.14)*3.2,2.));
    float d=e-p.y;
    float m=smoothstep(-px,px,d);
    float deep=clamp(d*1.1,0.,1.);
    float cl=fbm(p*2.1+vec2(uTime*.03,-uTime*.05+uRise*.6));
    vec3 c=mix(vec3(.30,.145,.065),vec3(.115,.047,.022),smoothstep(0.,.75,deep));
    c+=vec3(.15,.07,.03)*pow(cl,2.2)*1.3;
    float lightc=exp(-length((p-uCup)*vec2(1.,.9))*2.1);
    c+=vec3(.20,.095,.04)*lightc;
    float foam=smoothstep(.055,.0,d+(vnoise(p*38.)-.5)*.03);
    c=mix(c,vec3(.66,.41,.21)*(.82+.3*vnoise(p*90.)),foam*.85);
    c=mix(c,vec3(.93,.76,.54),smoothstep(.006,.0,abs(d-.006))*.7);
    c*=1.-.35*dot(p,p)/max(uAspect*uAspect*.25,.3);
    col=vec4(c,m);
  }
  if(uMilk>0. && uDrip<1.){
    vec2 w=vec2(fbm(p*1.7+uTime*.04),fbm(p*1.7+vec2(5.2,1.3)-uTime*.03));
    float n=fbm(p*2.3+w*2.4);
    float reach=uAspect*.5+.9;
    float f=uMilk*(reach+.75)-length(p-uCup)*(.92)-.32+(n-.5)*1.05*(1.-uMilk*.35);
    float m=smoothstep(0.,.03,f);
    vec3 cream=mix(vec3(.972,.912,.800),vec3(.955,.800,.610),smoothstep(.15,-.75,p.y)*.55);
    cream+=vec3(.028,.05,.075)*(1.-smoothstep(0.,1.,length(p-vec2(-.15,.2))));
    cream-=vec3(.045,.085,.125)*smoothstep(.35,1.1,length(p*vec2(.8,1.)));
    float band=f+(w.x-.5)*.25;
    vec3 c=mix(vec3(.46,.25,.125),vec3(.80,.62,.43),smoothstep(0.,.16,band));
    c=mix(c,cream,smoothstep(.10,.42,band));
    c=mix(c,cream,smoothstep(.9,1.,uMilk));
    col=mix(col,vec4(c,1.),m);
  }
  if(uDrip>0.){
    float front=.62-uDrip*1.5;
    float sd=1e3;
    float cw=.085;
    float id=floor(p.x/cw);
    for(float i=-2.;i<=2.;i++){
      float k=id+i;
      float h=hash12(vec2(k,3.7)), h2=hash12(vec2(k,9.1));
      float x=(k+.5+(h2-.5)*.5)*cw;
      float len=(pow(h,2.4)*.62+.02)*smoothstep(0.,.35,uDrip)*(1.+.15*sin(uTime*.5+k));
      float r=.010+.017*h2;
      vec2 q=vec2(p.x-x,p.y-(front-len));
      q.y-=clamp(q.y,0.,1.5);
      float bulb=length(vec2(p.x-x,(p.y-(front-len))*.8))-r*1.35;
      sd=smin(sd,min(length(q)-r,bulb),.03);
    }
    sd=smin(sd,front+.02*sin(p.x*7.)-p.y,.07);
    float m=smoothstep(px,-px,sd);
    vec3 esp=vec3(.082,.036,.020);
    float g=fbm(p*vec2(3.,1.2)+vec2(0.,uTime*.03+uDrip));
    vec3 c=esp+vec3(.06,.026,.011)*g;
    c+=vec3(.13,.062,.028)*exp(-length((p-vec2(0.,.05))*vec2(.9,1.2))*2.6)*smoothstep(.6,1.,uDrip);
    float rim=smoothstep(-.022,-.002,sd);
    c=mix(c,vec3(.36,.17,.075),rim*.8);
    c+=vec3(.8,.62,.45)*smoothstep(.0035,.0,abs(sd+.009))*smoothstep(.45,.75,vnoise(p*vec2(16.,7.)))*.55;
    vec3 night=vec3(.028,.013,.008);
    night+=vec3(.20,.098,.042)*exp(-length((p-uPool)*vec2(.8,1.25))*2.7);
    c=mix(c,night,uDusk);
    col=mix(col,vec4(c,1.),m);
  }
  if(col.a<.002) discard;
  col.rgb+=(hash12(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018;
  gl_FragColor=col;
}`;

const SOURCE = frag.replace('${OCT}', live.low ? '3' : '4');

// The room lives on a separate canvas under the text. It is soft, so it renders at a lower
// resolution than the objects, and only when something in it has changed.
function makeRoom(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const shader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
    out vec2 vUv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    #define varying in
    #define gl_FragColor fragOut
    out vec4 fragOut;
    ${SOURCE.replace('gl_FragColor=col;', 'gl_FragColor=vec4(col.rgb*col.a,col.a);')}`));
  gl.linkProgram(program);
  gl.useProgram(program);
  const loc = {};
  let key = '', frame = 0, w = 0, h = 0;
  return (u, width, height) => {
    const scale = live.low ? 0.6 : Math.min(1, 1500 / width), nw = Math.round(width * scale), nh = Math.round(height * scale);
    const still = u.uMilk === 1 && u.uDrip === 0, empty = u.uRise === 0;
    const now = [nw, nh, u.uRise, u.uMilk, u.uDrip, u.uDusk, u.uPool[0], u.uPool[1]].map((n) => n.toFixed(4)).join();
    frame++;
    if (now === key && (still || empty || frame % 2)) return;
    key = now;
    if (nw !== w || nh !== h) { canvas.width = w = nw; canvas.height = h = nh; gl.viewport(0, 0, w, h); }
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (empty) return;
    for (const k in u) {
      loc[k] ??= gl.getUniformLocation(program, k);
      Array.isArray(u[k]) ? gl.uniform2f(loc[k], ...u[k]) : gl.uniform1f(loc[k], u[k]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// The same waterline as in the shader, so the rising coffee swallows the headline in front of the cup.
const fr = (v) => v - Math.floor(v), mixn = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let a = fr(x * 0.1031), b = fr(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return mixn(mixn(hash(i, j), hash(i + 1, j), u), mixn(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
function waterline(x, u) {
  const agit = Math.sin(u.uRise * 3.1416);
  return -0.62 + 1.28 * u.uRise + (Math.sin(x * 3.1 + u.uTime * 0.9) * 0.022 + Math.sin(x * 6.7 - u.uTime * 1.3) * 0.011) * (0.4 + agit)
    + (noise(x * 2.2, u.uTime * 0.35) - 0.5) * 0.16 * agit + 0.1 * agit * Math.exp(-(((x - u.uCup[0] + 0.14) * 3.2) ** 2));
}
let dipped = null;
function dip(el, u, size) {
  const state = u.uRise <= 0 ? 'dry' : u.uRise >= 1 ? 'gone' : 'wet';
  if (state === dipped && state !== 'wet') return;
  dipped = state;
  el.style.visibility = state === 'gone' ? 'hidden' : '';
  if (state !== 'wet') { el.style.clipPath = ''; return; }
  const top = el.getBoundingClientRect().top, pts = ['0 -20%', '100% -20%'];
  for (let i = 32; i >= 0; i--) pts.push(`${((i / 32) * 100).toFixed(1)}% ${((0.5 - waterline((i / 32 - 0.5) * u.uAspect, u)) * size.height - top).toFixed(1)}px`);
  el.style.clipPath = `polygon(${pts.join()})`;
}

export default function Backdrop() {
  const title = useRef();
  const room = useRef();
  useEffect(() => { title.current = document.querySelector('.hero__back h1'); dipped = null; room.current = makeRoom(document.querySelector('.back')); }, []);
  useFrame(({ viewport, size }) => {
    const H = viewport.height, cup = live.cupPos, a = live.anchors.saucer;
    const u = {
      uTime: live.time, uAspect: viewport.width / H, uRise: cue.rise, uMilk: cue.milk, uDrip: cue.drip, uDusk: cue.dusk,
      uCup: cup ? [cup.x / H, cup.y / H] : [0, 0],
      uPool: a && cue.dusk > 0 ? [a.x / H, a.y / H + 0.12] : [0, 0],
    };
    room.current?.(u, size.width, size.height);
    if (title.current) dip(title.current, u, size);
  });
  return null;
}
