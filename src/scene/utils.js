import * as THREE from 'three';

export const FONT = '"Anybody Variable"';

export function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

export const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<OCT;i++){ s+=a*vnoise(p); p=m*p; a*=.5; } return s; }
`;

// A soft round shadow that sits behind floating objects on the light scenes.
let shadowTex;
export function softShadowTexture() {
  shadowTex ||= canvasTexture(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(122,58,20,.52)');
    r.addColorStop(0.45, 'rgba(132,66,24,.24)');
    r.addColorStop(1, 'rgba(140,72,28,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
  return shadowTex;
}

// Converts a DOM rect to world units on the z = 0 plane.
export function rectToWorld(el, size, viewport, out) {
  const r = el.getBoundingClientRect();
  out.x = ((r.left + r.width / 2) / size.width - 0.5) * viewport.width;
  out.y = (0.5 - (r.top + r.height / 2) / size.height) * viewport.height;
  out.w = (r.width / size.width) * viewport.width;
  out.h = (r.height / size.height) * viewport.height;
  out.visible = r.bottom > -size.height * 0.35 && r.top < size.height * 1.35;
  return out;
}


// Bakes a colour gradient into the vertices: soft occlusion and warm bounce light at no cost per frame.
export function shade(geo, fn) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i), i), i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
export const ramp = (a, b, t) => { const k = Math.min(1, Math.max(0, t)), e = k * k * (3 - 2 * k); return a.map((v, i) => v + (b[i] - v) * e); };
