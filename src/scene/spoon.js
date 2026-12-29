import * as THREE from 'three';
import { NOISE, ramp, shade } from './utils.js';

const PROFILE = [[0.001, 0.05], [0.6, 0.05], [0.64, 0.075], [0.7, 0.055], [1.2, 0.12], [1.62, 0.27], [1.68, 0.3], [1.69, 0.275], [1.62, 0.225], [1.2, 0.06], [0.75, 0], [0.001, 0]];
export const saucerGeometry = (seg) => shade(new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), seg), (x, y, z) => ramp([0.42, 0.27, 0.18], [1, 1, 1], (Math.hypot(x, z) - 0.55) / 0.6));

// Height of the saucer's upper face at a distance from its centre; past the rim it is the table.
export function saucerHeight(r) {
  for (let i = 0; i < 6; i++) {
    const [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1];
    if (r <= r1) return y0 + ((y1 - y0) * (r - r0)) / (r1 - r0);
  }
  return r < 1.7 ? 0.3 : 0;
}

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// A teaspoon as one closed surface: hollow bowl, narrow neck, handle that widens toward the end. Runs along +x.
function spoonShape() {
  const L = 96, M = 28, len = 2.05, pos = [], idx = [];
  for (let i = 0; i <= L; i++) {
    const x = (i / L) * len;
    const b = Math.min(1, x / 0.62), bowl = 1 - step(0.5, 0.74, x);
    const egg = 0.2 * Math.sqrt(Math.max(0, 1 - (b * 2 - 1) ** 2)) * (1.06 - 0.12 * b);
    const handle = mix(0.036, 0.075, step(0.95, 1.9, x)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (x - (len - 0.075)) / 0.075) ** 2));
    const w = Math.max(0.0015, x < 0.31 ? egg : Math.max(egg, handle * step(0.4, 0.66, x)));
    const depth = 0.085 * bowl * Math.sqrt(Math.max(0, 1 - (b * 2 - 1) ** 2));
    const y = 0.09 * step(0.45, 0.85, x) - 0.03 * step(1.1, 2.05, x);
    const th = Math.min(w, mix(0.011, 0.02, step(0.5, 0.8, x)));
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(x, y - depth * (1 - c * c) + s * th, c * w);
    }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + ((j + 1) % M);
    idx.push(a, a + M, b, b, a + M, b + M);
  }
  for (const [ring, flip] of [[0, false], [L * M, true]]) for (let j = 1; j < M - 1; j++) flip ? idx.push(ring, ring + j + 1, ring + j) : idx.push(ring, ring + j, ring + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/*
  Lays the spoon on the saucer the way it would come to rest: for every possible tilt, find the lowest
  height with no point below the porcelain, then keep the tilt where the spoon's weight sits lowest.
*/
export function restingSpoon({ offset = 1.29, start = -0.5, turn = 0.62 } = {}) {
  const g = spoonShape(), p = g.attributes.position;
  let best = null;
  for (let tilt = -0.1; tilt <= 0.4; tilt += 0.005) {
    const c = Math.cos(tilt), s = Math.sin(tilt);
    let lift = -9, mean = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * c - p.getY(i) * s + start, y = p.getX(i) * s + p.getY(i) * c;
      lift = Math.max(lift, saucerHeight(Math.hypot(x, offset + p.getZ(i))) - y);
      mean += y / p.count;
    }
    if (!best || lift + mean < best.h) best = { h: lift + mean, tilt, lift };
  }
  g.setAttribute('aL', p.clone()); // where each point is along the spoon itself
  const m = new THREE.Matrix4().makeRotationZ(best.tilt).setPosition(start, best.lift + 0.004, offset);
  g.applyMatrix4(m);
  g.rotateY(turn);
  g.userData.rest = new THREE.Matrix4().makeRotationY(turn).multiply(m);
  g.computeVertexNormals();
  return g;
}

// Coffee left on the metal: a thin amber film up to an uneven line, darker where it pools in the bowl.
export function stainable(m) {
  m.stain = { uLine: { value: 0 }, uFilm: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.stain);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=aL;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        #define OCT 3
        ${NOISE}
        varying vec3 vL; uniform float uLine,uFilm;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n=fbm(vL.xz*vec2(5.,13.)+3.), line=uLine-.16*n-.10*vnoise(vec2(vL.z*42.,2.));
        float film=smoothstep(line+.02,line-.05,vL.x)*uFilm*step(.001,uLine);
        float pool=smoothstep(1.,.45,length(vec2((vL.x-.30)/.24,vL.z/.13))+(n-.5)*.5)*film;
        film*=.62+.6*smoothstep(.3,.65,n);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.034,.008),clamp(film,0.,.93));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.003,.001),pool*.95);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.35*clamp(film,0.,1.)-.6*pool;');
  };
  return m;
}
