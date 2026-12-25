/** src/look/_shape.mjs: 거리장으로 둥근 모양을 빚는 도구 (gun/_build.mjs, guard/_build.mjs 공용). 브라우저에서 쓰지 않는다 */
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const cone = (a, b, ra, rb) => { // 양 끝 반지름이 다른 캡슐
  const ba = b.clone().sub(a), l2 = ba.lengthSq();
  return (p) => { const x = p.x - a.x, y = p.y - a.y, z = p.z - a.z; const h = Math.min(1, Math.max(0, (x * ba.x + y * ba.y + z * ba.z) / l2)); return Math.hypot(x - ba.x * h, y - ba.y * h, z - ba.z * h) - (ra + (rb - ra) * h); };
};
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** 표면망(surface nets): 격자 칸마다 정점 하나, 법선은 거리장 기울기 */
export function mesh(field, lo, hi, s) {
  const nx = Math.ceil((hi.x - lo.x) / s) + 1, ny = Math.ceil((hi.y - lo.y) / s) + 1, nz = Math.ceil((hi.z - lo.z) / s) + 1, F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), p = V(0, 0, 0);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(p.set(lo.x + i * s, lo.y + j * s, lo.z + k * s));
  const vid = new Int32Array(nx * ny * nz).fill(-1), vs = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let n = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    if (!n) continue;
    vid[id(i, j, k)] = vs.length; const v = V(lo.x + (i + x / n) * s, lo.y + (j + y / n) * s, lo.z + (k + z / n) * s);
    for (let it = 0; it < 3; it++) { const g = grad(field, v), d = field(v); v.addScaledVector(g, -d); } // 표면으로 당긴다
    vs.push(v);
  }
  const pos = [], nrm = [], quad = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) { const v = vs[q], g = grad(field, v); pos.push(v.x, v.y, v.z); nrm.push(g.x, g.y, g.z); } };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[id(i, j, k)] < 0;
    if (a !== (F[id(i + 1, j, k)] < 0)) { const q = [vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)]]; quad(...(a ? q : q.reverse())); }
    if (a !== (F[id(i, j + 1, k)] < 0)) { const q = [vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)]]; quad(...(a ? q : q.reverse())); }
    if (a !== (F[id(i, j, k + 1)] < 0)) { const q = [vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)]]; quad(...(a ? q : q.reverse())); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g;
}
const _g = V(0, 0, 0), _q = V(0, 0, 0);
export function grad(f, v) { const e = 0.0004; _g.set(f(_q.set(v.x + e, v.y, v.z)) - f(_q.set(v.x - e, v.y, v.z)), f(_q.set(v.x, v.y + e, v.z)) - f(_q.set(v.x, v.y - e, v.z)), f(_q.set(v.x, v.y, v.z + e)) - f(_q.set(v.x, v.y, v.z - e))); return _g.clone().normalize(); }
