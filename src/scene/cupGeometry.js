import * as THREE from 'three';
import { ramp, shade } from './utils.js';

export const CUP_H = 1.45;
export const CUP_R = 1.0;
const V = (x, y) => new THREE.Vector2(x, y);

const outer = new THREE.SplineCurve([V(0.55, 0.05), V(0.68, 0.11), V(0.81, 0.26), V(0.895, 0.5), V(0.94, 0.8), V(0.97, 1.12), V(1.0, 1.4)]).getPoints(40);
const inner = new THREE.SplineCurve([V(0.94, 1.4), V(0.905, 1.12), V(0.875, 0.8), V(0.825, 0.5), V(0.7, 0.26), V(0.45, 0.16), V(0.001, 0.14)]).getPoints(40);

// Inner wall radius by height, shared with the coffee shader.
export const PROFILE_N = 16;
export const innerProfile = (() => {
  const out = [];
  for (let i = 0; i < PROFILE_N; i++) {
    const y = 0.14 + ((CUP_H - 0.14) * i) / (PROFILE_N - 1);
    let r = 0.94;
    for (let k = 0; k < inner.length - 1; k++) {
      const a = inner[k], b = inner[k + 1];
      if (y <= a.y && y >= b.y) r = b.x + ((a.x - b.x) * (y - b.y)) / (a.y - b.y || 1);
    }
    out.push(r);
  }
  return out;
})();

export function bodyGeometry(seg) {
  const rim = [];
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    rim.push(V(0.97 + Math.cos(a) * 0.03, 1.4 + Math.sin(a) * 0.045));
  }
  const pts = [...outer, ...rim, ...inner];
  const geo = new THREE.LatheGeometry(pts, seg);
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const j = i % pts.length;
    uv.setY(i, j < outer.length ? pos.getY(i) / CUP_H : 0.995);
  }
  // the wall picks up warmth toward the foot, the inside falls into shadow
  return shade(geo, (x, y, z, i) => (i % pts.length < outer.length + 5
    ? ramp([0.88, 0.74, 0.62], [1, 1, 1], y / (CUP_H * 0.62))
    : ramp([0.52, 0.38, 0.28], [1, 1, 1], (y - 0.1) / (CUP_H * 0.92))));
}

export const footGeometry = (seg) =>
  new THREE.LatheGeometry([V(0.001, 0.05), V(0.44, 0.05), V(0.46, 0.0), V(0.52, 0.0), V(0.55, 0.012), V(0.56, 0.06)], seg);

// Handle: an elliptical section swept along a curve, flared where it joins the wall.
export function handleGeometry(n, m) {
  const curve = new THREE.CatmullRomCurve3(
    [[0.9, 1.16], [1.12, 1.24], [1.4, 1.16], [1.52, 0.88], [1.42, 0.58], [1.16, 0.4], [0.84, 0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false, 'centripetal',
  );
  const pos = [], idx = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const nx = -t.y, ny = t.x;
    const flare = Math.pow(Math.abs(u - 0.5) * 2, 6);
    const a = 0.062 + flare * 0.05, b = 0.125 + flare * 0.06;
    for (let j = 0; j < m; j++) {
      const th = (j / m) * Math.PI * 2;
      const c = Math.cos(th) * a, s = Math.sin(th) * b;
      pos.push(p.x + nx * c, p.y + ny * c, s);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m;
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(0.995), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return shade(geo, (x) => ramp([0.74, 0.55, 0.42], [1, 1, 1], (x - 0.84) / 0.42));
}
