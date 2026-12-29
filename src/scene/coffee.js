import * as THREE from 'three';
import { NOISE } from './utils';

// The look of black coffee from above: almost black, amber where it thins out at the wall,
// a broken ring of small bubbles, ripples around the point where a stream lands.
const TOP = /* glsl */ `
#define OCT 4
${NOISE}
uniform float uTime,uStir,uFresh,uSwirl,uTwist; uniform vec2 uHit;
vec2 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=8.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=i+g; vec2 o=vec2(hash12(c),hash12(c+19.7)); float r=.35+.65*hash12(c+7.3); float d=length(g+o-f)/r; if(d<a){a=d;id=hash12(c+3.1);} } return vec2(a,id); }
float gFoam=0.;
vec3 coffeeTop(vec2 p,float edge){
  float turn=uTime*.035+uSwirl-uTwist*length(p); float ca=cos(turn),sa=sin(turn); vec2 q=mat2(ca,-sa,sa,ca)*p;
  float n=fbm(q*2.7+fbm(q*3.1)*.7);
  vec3 c=mix(vec3(.020,.0062,.0022),mix(vec3(.05,.016,.005),vec3(.21,.066,.014),uFresh),exp(-max(edge,0.)*13.));
  c+=vec3(.022,.009,.003)*smoothstep(.45,.75,n);
  // foam gathers along the wall in uneven banks and leaves a faint drifting haze in the middle
  float bank=.022+.095*smoothstep(.4,.8,n);
  float ring=smoothstep(bank,bank*.25,edge+(hash12(floor(q*90.))-.5)*.012);
  float haze=smoothstep(.55,.85,n)*.07;
  vec2 b1=cell(q*21.), b2=cell(q*47.);
  float film=max(smoothstep(.55,1.,b1.x)*.9,.35+.5*smoothstep(.4,1.,b2.x));
  vec3 foam=mix(vec3(.15,.062,.022),vec3(.43,.25,.115),film);
  gFoam=clamp((ring*(.72+.28*b2.y)+haze*(1.-ring))*uFresh,0.,1.);
  return mix(c,foam,gFoam);
}
vec2 ripple(vec2 p){ vec2 d=p-uHit; float r=length(d)+1e-4; return d/r*(sin(r*34.-uTime*13.)*.6+sin(r*19.-uTime*8.)*.4)*(.006+.22*uStir)*exp(-r*2.1); }
`;

export function makeSurface({ head, edge, cut = '' }, extra = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, specularIntensity: 0.75, ior: 1.34, side: THREE.DoubleSide });
  m.uniforms = { uMat: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uStir: { value: 0 }, uFresh: { value: 1 }, uSwirl: { value: 0 }, uTwist: { value: 0 }, uHit: { value: new THREE.Vector2() }, ...extra };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMat; varying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(uMat*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${TOP}\nvarying vec3 vP;\n${head}`)
      .replace('#include <color_fragment>', `float rr=length(vP.xz), edge=${edge}; ${cut} diffuseColor.rgb=coffeeTop(vP.xz,edge);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,gFoam);')
      .replace('#include <normal_fragment_maps>', 'vec2 rip=ripple(vP.xz); normal=normalize(normal+vec3(rip.x,rip.y*.6,0.));');
  };
  m.customProgramCacheKey = () => `coffee-top-${edge}`;
  return m;
}

// Coffee seen from the side. Light is absorbed along the way through it, blue first and red last,
// so thin parts glow amber and thick parts go black. `thick` is the depth in scene units.
export const AMBIENT = { value: 0.5 };
export function makeBody(thick, options = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#0c0402', roughness: 0.05, specularIntensity: 1, ior: 1.34, ...options });
  m.thick = { value: thick };
  m.onBeforeCompile = (s) => {
    s.uniforms.uThick = m.thick;
    s.uniforms.uAmb = AMBIENT;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uThick,uAmb;')
      .replace('#include <opaque_fragment>', `
        float path=uThick*abs(dot(normalize(vViewPosition),normal))+uThick*.02;
        outgoingLight+=vec3(.92,.76,.55)*uAmb*exp(-vec3(2.5,4.5,8.2)*path);
        #include <opaque_fragment>`);
  };
  return m;
}
