/**
 * src/look/maps/choga.js: 초가 마을 부품 (look/trial1). 이엉 지붕, 초가집, 흙담과 돌담, 싸리울, 시전 행랑.
 *
 * 겉모습과 충돌체를 한자리에서 같이 짓는다. 충돌체는 화면에 넣지 않는 무리(solids)에 두고, 표면 태그와 두께는 본편의 관통 표를 그대로 탄다:
 * 흙벽 12 cm, 널벽 4.5 cm, 창호지 0.3 mm, 이엉 26 cm, 토담 40 cm(아랫단은 돌이라 막힌다).
 * DOM 을 쓰지 않는다: gi/_bake.mjs 가 node 에서 같은 마을을 지어 빛을 굽는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, addGableRoof, tileGeometry, rafterGeometry } from '../../world/kit.js';
import { HANJI_LATTICE, hanjiLatticeCount } from '../../world/level.js';
import { V, lcg } from '../parts.js';

const { lerp, clamp } = THREE.MathUtils, UP = V(0, 1, 0);
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 매끈한 값 잡음 (-1..1) */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k); let r = 0;
  for (let n = 0; n < 8; n++) { const a = n & 1, b = (n >> 1) & 1, c = n >> 2; r += (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w) * hash(i + a, j + b, k + c); }
  return r * 2 - 1;
}
/** 집 한 채의 자리: u 길이, y 높이, w 깊이(앞이 +) */
export const frame = (cx, cz, ry) => { const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, w) => V(cx + u * c + w * s, y, cz - u * s + w * c); P.ry = ry; P.m = new THREE.Matrix4().makeRotationY(ry).setPosition(cx, 0, cz); return P; };

export function createChoga({ A, physics, K }) {
  const { R, rnd, batch, put, rod, plank, lathe, gray, brush } = K, solids = new THREE.Group(), ao = new THREE.Group(), rooms = [], bag = new Map(); let serial = 0;
  const strand = lcg(77);

  /* ---------------------------------------------------------------- 충돌체와 묶음 */
  const solidGeo = (surface, name, geo) => { const m = new THREE.Mesh(geo); m.name = name; m.userData.surface = surface; solids.add(m); m.updateMatrixWorld(true); physics.addStaticMesh(m, surface, A.LAYER_STATIC); return m; };
  const boxes = new Map(), boxGeo = (w, h, d) => { const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`; if (!boxes.has(k)) boxes.set(k, new THREE.BoxGeometry(w, h, d)); return boxes.get(k); };
  /** 네모난 충돌체 (가운데 p, 크기 w h d) */
  const solid = (surface, p, w, h, d, ry = 0, rx = 0, rz = 0, name = 'solid') => { const m = new THREE.Mesh(boxGeo(w, h, d)); m.name = `${name}_${serial++}`; m.userData.surface = surface; m.position.copy(p); m.rotation.set(rx, ry, rz, 'YXZ'); solids.add(m); ao.add(m.clone()); m.updateMatrixWorld(true); physics.addStaticMesh(m, surface, A.LAYER_STATIC); return m; };
  const drum = (surface, x, y, z, r, h, seg = 10) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y + h / 2, z); ao.add(new THREE.Mesh(g)); return solidGeo(surface, `drum_${serial++}`, g); };
  /** 세계 좌표 지오메트리를 재질과 자리(22 m 칸)로 모아 한 번에 그린다 */
  const paint = (mat, geo, shadow = true) => { geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(V()), k = `${mat}|${Math.floor(c.x / 22)}|${Math.floor(c.z / 22)}|${shadow ? 1 : 0}`; if (!bag.has(k)) bag.set(k, []); bag.get(k).push(geo); };
  const block = (mat, p, w, h, d, ry = 0, tint = null, rx = 0, rz = 0) => K.box(mat, p.x, p.y, p.z, w, h, d, ry, rx, rz, tint);
  /** 그림과 충돌체를 같이 */
  const both = (surface, mat, p, w, h, d, ry = 0, tint = null, rx = 0, rz = 0) => { block(mat, p, w, h, d, ry, tint, rx, rz); return solid(surface, p, w, h, d, ry, rx, rz); };

  /* ---------------------------------------------------------------- 길을 따라 밀어낸 몸 */
  /** 꺾은선을 촘촘히 나누고 자리마다 옆 방향을 준다 */
  function trail(pts, step) {
    const P = pts.map(([x, z]) => V(x, 0, z)), out = [];
    for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.round(P[i].distanceTo(P[i + 1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) out.push({ p: P[i].clone().lerp(P[i + 1], k / n), corner: (k === 0 && i > 0) || (k === n && i < P.length - 2) }); }
    out.forEach((o, i) => { const a = out[Math.max(i - 1, 0)].p, b = out[Math.min(i + 1, out.length - 1)].p, d1 = o.p.clone().sub(a).setY(0), d2 = b.clone().sub(o.p).setY(0); if (d1.lengthSq() < 1e-8) d1.copy(d2); if (d2.lengthSq() < 1e-8) d2.copy(d1); d1.normalize(); d2.normalize(); const d = d1.clone().add(d2).normalize(); o.n = V(d.z, 0, -d.x).multiplyScalar(1 / Math.max(d.dot(d2), 0.5)); });
    return out;
  }
  /** 닫힌 단면 [[옆, 높이]...] (반시계)을 길을 따라 민다. smooth 면 단면 모서리도 둥글게 읽힌다 */
  function sweep(path, poly, { amp = 0, freq = 1.4, smooth = false, y = 0 } = {}) {
    const n = poly.length, pos = [], idx = [], ring = path.map(({ p, n: s }) => poly.map(([o, h]) => { const q = V(p.x + s.x * o, y + h, p.z + s.z * o); if (amp) { const k = amp * noise(q.x * freq + 31, q.y * freq * 1.3, q.z * freq + 17); q.x += s.x * k * Math.sign(o || 1); q.z += s.z * k * Math.sign(o || 1); q.y += amp * 0.7 * noise(q.x * freq * 0.7, 9.3, q.z * freq * 0.7) * (h > 0.05 ? 1 : 0); } return q; }));
    const add = (q) => { pos.push(q.x, q.y, q.z); return pos.length / 3 - 1; };
    if (smooth) { const id = ring.map((r) => r.map(add)); for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; idx.push(id[i][j], id[i][k], id[i + 1][k], id[i][j], id[i + 1][k], id[i + 1][j]); } }
    else for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = ring.map((r) => add(r[j])), b = ring.map((r) => add(r[k])); for (let i = 0; i < path.length - 1; i++) idx.push(a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]); }
    for (const [r, flip] of [[ring[0], true], [ring[ring.length - 1], false]]) { const id = r.map(add), c = add(r.reduce((s, q) => s.add(q), V()).divideScalar(n)); for (let j = 0; j < n; j++) { const k = (j + 1) % n; if (flip) idx.push(c, id[k], id[j]); else idx.push(c, id[j], id[k]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  /* ---------------------------------------------------------------- 이엉 끝 지푸라기 */
  const strips = [0, 1, 2].map((v) => () => { // 폭 0.5 m 한 묶음: 아래로 처진 가는 뿔
    const pos = []; for (let i = 0; i < 15; i++) { const x = -0.25 + 0.5 * (i + strand()) / 15, z = -0.05 + 0.07 * strand(), L = 0.07 + 0.13 * strand() * (0.6 + 0.4 * v), r = 0.006 + 0.005 * strand(), tx = x + (strand() - 0.5) * 0.06, tz = z + 0.01 + 0.05 * strand(), c = [0, 1, 2].map((k) => [x + r * Math.cos(k * 2.094), 0.05, z + r * Math.sin(k * 2.094)]); for (let k = 0; k < 3; k++) { const a = c[k], b = c[(k + 1) % 3]; pos.push(...a, ...b, tx, -L, tz); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  });
  const _fm = new THREE.Matrix4(), _fx = V(), _fz = V();
  /** 점 p 에서 접선 t, 바깥 o 로 늘어진 짚 한 묶음 */
  const fringe = (mat, p, t, o, s = 1) => { _fx.copy(t).setY(0).normalize(); _fz.copy(o).setY(0).normalize(); const v = Math.floor(R() * 3); _fm.makeBasis(_fx.clone().multiplyScalar(s), V(0, rnd(0.7, 1.25), 0), _fz); _fm.setPosition(p); put(batch(`rope_fringe${v}_${mat}`, strips[v], mat, { shadow: false }), _fm); };

  /* ---------------------------------------------------------------- 이엉 지붕: 모서리가 둥근 우진각 */
  /**
   * 고리를 처마(s=1)에서 용마루(s=0)로 쌓는다. 이엉은 단마다 조금씩 겹쳐 턱이 진다.
   * @returns {(u: number, w: number) => number} 지붕 바깥 면 높이 (박 따위를 얹을 때)
   */
  function thatch({ P, u0 = 0, w0 = 0, len, dep, eaveY, rise, over = 0.7, mat = 'THATCH', ropes = true, courses = 7, M = 72, thick = 0.26, hair = true }) {
    const a = len / 2 + over * 1.25, b = dep / 2 + over, r = Math.max(0.2, len / 2 - dep * 0.30), seed = P(u0, 0, w0);
    // 바깥 둘레의 점: 네 귀는 둥글고 변은 고르게. 고리마다 같은 번호끼리 잇는다
    const rho = 0.52 * b, sx = 2 * (a - rho), sz = 2 * (b - rho), arc = rho * Math.PI / 2, total = 2 * (sx + sz) + 4 * arc, spec = (m) => Array.from({ length: m }, (_, k) => { let d = (k / m) * total; for (let c = 0; c < 4; c++) { const e = c % 2 ? sx : sz; if (d < e) return { c, f: d / e }; d -= e; if (d < arc) return { c, t: d / arc }; d -= arc; } return { c: 0, f: 0 }; });
    const flat = (q, s) => { // 귀 번호 c: 0 오른쪽 변(+u) → 앞오른귀 …
      const A0 = r + (a - r) * s, B0 = b * s, rr = Math.min(0.52 * B0, A0), hx = A0 - rr, hz = B0 - rr, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], ang = (c) => c * Math.PI / 2;
      if (q.t !== undefined) { const [i, j] = C[q.c], t = ang(q.c) + q.t * Math.PI / 2; return [i * hx + rr * Math.cos(t), j * hz + rr * Math.sin(t)]; }
      const [i0, j0] = C[(q.c + 3) % 4], [i1, j1] = C[q.c], t = ang(q.c); return [lerp(i0, i1, q.f) * hx + rr * Math.cos(t), lerp(j0, j1, q.f) * hz + rr * Math.sin(t)];
    };
    const crown = (s) => eaveY + rise * (1 - s ** 1.42) - 0.10 * s ** 9;
    const build = (rings, m, wobble) => {
      const q = spec(m), pos = [], idx = []; for (const { s, dy } of rings) for (const e of q) { const [u, w] = flat(e, s), p = P(u0 + u, 0, w0 + w); p.y = crown(Math.min(s, 1)) + dy; if (wobble) p.y += (dy > -0.05 ? 1 : 0.5) * (0.05 * noise(p.x * 0.9 + seed.x, 3.1, p.z * 0.9) + 0.018 * noise(p.x * 4.1, 7.7, p.z * 4.1)); pos.push(p.x, p.y, p.z); }
      for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < m; k++) { const l = (k + 1) % m, p = i * m + k, n = i * m + l, o = p + m, v = n + m; idx.push(p, o, v, p, v, n); }
      let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    };
    const top = []; for (let c = 0; c < courses; c++) { const s0 = 1 - c / courses, s1 = 1 - (c + 1) / courses; top.push({ s: s0 + (c ? 0.008 : 0), dy: c ? 0.055 : 0 }, { s: lerp(s0, s1, 0.5), dy: 0.03 }, { s: Math.max(s1 + 0.012, 0), dy: 0 }); } top[top.length - 1].s = 0;
    const under = [0, 0.3, 0.6, 0.86, 0.975].map((s) => ({ s, dy: -thick })), lip = [{ s: 1.0, dy: -thick * 0.94 }, { s: 1.012, dy: -thick * 0.45 }];
    const g = build([...under, ...lip, ...top], M, true); g.computeVertexNormals(); paint(mat, g);
    { const c = build([0, 0.5, 0.97].map((s) => ({ s, dy: -thick })).concat([{ s: 1.0, dy: -thick * 0.6 }, { s: 1, dy: 0 }, { s: 0.72, dy: 0.02 }, { s: 0.42, dy: 0.02 }, { s: 0.16, dy: 0.02 }, { s: 0, dy: 0.02 }]), 28, false).toNonIndexed(), p = c.attributes.position.array, keep = []; // 넓이 없는 삼각형은 뺀다
      const e = V(), f = V(); for (let i = 0; i < p.length; i += 9) { e.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]); f.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]); if (e.cross(f).lengthSq() > 1e-8) keep.push(...p.slice(i, i + 9)); }
      const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); solidGeo('THATCH', `thatch_${serial++}`, h); }
    const on = (q, s, dy = 0) => { const [u, w] = flat(q, s), p = P(u0 + u, 0, w0 + w); p.y = crown(s) + dy + 0.05 * noise(p.x * 0.9 + seed.x, 3.1, p.z * 0.9); return p; };
    if (hair) { const n = Math.round(total / 0.40), q = spec(n); for (let k = 0; k < n; k++) { const p = on(q[k], 1, -thick * 0.62), t = on(q[(k + 1) % n], 1).sub(on(q[k], 1)), o = p.clone().sub(P(u0, p.y, w0)); fringe(mat, p, t, V(t.z, 0, -t.x).multiplyScalar(Math.sign(t.z * o.x - t.x * o.z) || 1), 0.95); } }
    if (ropes) { // 고사새끼: 용마루를 넘어 앞뒤 처마를 잡는 줄과 처마를 따라 도는 줄
      const walk = (pts) => { for (let i = 0; i < pts.length - 1; i++) rod('ROPE', pts[i], pts[i + 1], 0.013, 3); };
      const n = Math.max(3, Math.round(sx / 0.62)); for (let i = 0; i <= n; i++) { const f = i / n, side = (c, v) => Array.from({ length: 10 }, (_, k) => on({ c, f: v }, 1 - k / 9.6, 0.062)); walk([...side(1, 1 - f), ...side(3, f).reverse()]); }
      for (const s of [0.94, 0.66, 0.38]) { const q = spec(40), pts = q.map((e) => on(e, s, 0.075)); walk([...pts, pts[0]]); }
    }
    { // 용마름: 짚을 엮어 덮은 마루
      const n = 9, path = Array.from({ length: n }, (_, i) => { const p = P(u0 + lerp(-r - 0.18, r + 0.18, i / (n - 1)), 0, w0); return { p, n: V(-Math.sin(P.ry), 0, -Math.cos(P.ry)) }; }), y = crown(0) + 0.05 * noise(seed.x * 1.9, 3.1, seed.z * 0.9);
      paint(mat === 'THATCH_OLD' ? 'THATCH' : 'THATCH_NEW', sweep(path, [[-0.34, -0.10], [0.34, -0.10], [0.30, 0.05], [0.13, 0.13], [0, 0.17], [-0.13, 0.13], [-0.30, 0.05]], { amp: 0.03, freq: 3.2, smooth: true, y }));
    }
    return (u, w) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const s = (lo + hi) / 2, A0 = r + (a - r) * s, B0 = b * s; if (Math.abs(u - u0) <= A0 && Math.abs(w - w0) <= B0) hi = s; else lo = s; } return crown(hi); };
  }

  /* ---------------------------------------------------------------- 담 */
  /** 담. mud: 아랫단은 돌, 위는 흙(총탄이 뚫는다). stone: 전부 돌(막힌다). 위에 이엉이나 기와를 얹는다 */
  function wall(pts, { kind = 'mud', h = 1.45, t = 0.42, foot = 0.42, cap = 'thatch', mat = 'THATCH_OLD' } = {}) {
    const path = trail(pts, 0.62), a = t / 2 + 0.05, b = t / 2 - 0.01, name = `wall_${serial++}`;
    for (let i = 0; i < path.length - 1; i++) { const p = path[i].p, q = path[i + 1].p, m = new THREE.Mesh(boxGeo(1, 1, 1)); m.scale.set(Math.abs(p.x - q.x) + t, h, Math.abs(p.z - q.z) + t); m.position.copy(p).lerp(q, 0.5).setY(h / 2); ao.add(m); } // 접지 음영은 토막마다: 비스듬한 담을 한 상자로 보면 마당까지 어두워진다
    const slab = (surface, m, y0, y1, o0, o1, rows, amp) => { const L = [], n = rows; for (let i = 0; i <= n; i++) L.push([lerp(o0, o1, i / n), lerp(y0, y1, i / n)]); const poly = [...L.map(([o, y]) => [o, y]), ...L.slice().reverse().map(([o, y]) => [-o, y])]; const g = sweep(path, poly, { amp, freq: 1.9 }); paint(m, g); solidGeo(surface, name, g); };
    if (kind === 'stone') slab('GRANITE', 'GRANITE_WALL', -0.04, h, a, b, 5, 0.035);
    else { slab('GRANITE', 'GRANITE_WALL', -0.04, foot, a + 0.03, a + 0.01, 2, 0.04); slab('EARTH_WALL', kind === 'plaster' ? 'PLASTER' : 'MUD', foot, h, a - 0.03, b, 4, 0.025); }
    if (cap === 'thatch') {
      const w = t / 2 + 0.24, g = sweep(path, [[-w, -0.02], [w, -0.02], [w * 1.04, 0.06], [w * 0.74, 0.19], [w * 0.26, 0.285], [-w * 0.26, 0.285], [-w * 0.74, 0.19], [-w * 1.04, 0.06]], { amp: 0.05, freq: 1.3, smooth: true, y: h }); paint(mat, g); solidGeo('THATCH', name, g);
      for (let i = 0; i < path.length - 1; i++) { const p = path[i].p.clone().lerp(path[i + 1].p, 0.5), d = path[i + 1].p.clone().sub(path[i].p), n = path[i].n; for (const s of [1, -1]) fringe(mat, p.clone().addScaledVector(n, s * w * 0.99).setY(h + 0.02), d, n.clone().multiplyScalar(s), 1.25); }
      const rope = path.filter((_, i) => i % 2 === 0); for (const o of [-0.62, 0.62]) for (let i = 0; i < rope.length - 1; i++) rod('ROPE', rope[i].p.clone().addScaledVector(rope[i].n, o * w).setY(h + 0.245), rope[i + 1].p.clone().addScaledVector(rope[i + 1].n, o * w).setY(h + 0.245), 0.012, 3);
    } else if (cap === 'tile') {
      const w = t / 2 + 0.24, g = sweep(path, [[-w, 0], [w, 0], [w, 0.05], [0, 0.28], [-w, 0.05]], { y: h }); paint('ROOF_TILE', g); solidGeo('ROOF_TILE', name, g);
      const fine = trail(pts, 0.30); for (const { p, n } of fine) for (const s of [1, -1]) rod('ROOF_TILE', p.clone().addScaledVector(n, s * (w + 0.02)).setY(h + 0.075), p.clone().addScaledVector(n, s * 0.05).setY(h + 0.285), 0.052, 7);
      for (let i = 0; i < path.length - 1; i++) rod('ROOF_TILE', path[i].p.clone().setY(h + 0.33), path[i + 1].p.clone().setY(h + 0.33), 0.085, 8);
    }
  }
  /** 싸리울: 총탄은 거의 그대로 지나간다 */
  function hedge(a, b, h = 1.6) { const p = V(a[0], 0, a[1]), q = V(b[0], 0, b[1]), d = q.clone().sub(p), L = d.length(); brush(p, q, h); solid('WOOD_LATTICE', p.clone().lerp(q, 0.5).setY(h / 2), L, h, 0.05, Math.atan2(-d.z, d.x)); }
  /** 사립문: 기둥 둘과 열어 둔 싸리 문짝 */
  function brushGate(x, z, ry, w = 1.7) {
    const P = frame(x, z, ry), H = w / 2; for (const s of [-1, 1]) { rod('TIMBER', P(s * H, 0, 0), P(s * H, 2.05, 0), 0.075, 9, 0.9); drum('WOOD_COLUMN', P(s * H, 0, 0).x, 0, P(s * H, 0, 0).z, 0.07, 2.0, 8); }
    const a = P(-H, 0, 0), b = P(-H - 0.30, 0, -0.95 * w + 0.35); brush(a.clone().setY(0.08), b.clone().setY(0.08), 1.45);
  }

  /* ---------------------------------------------------------------- 창호 */
  const lat = new Set(), latKey = (len, up) => { const k = `ch_lat_${up ? 'v' : 'h'}_${len.toFixed(2)}`; if (!lat.has(k)) { lat.add(k); A.defineInstanced(k, up ? new THREE.BoxGeometry(T.LATTICE_T, len, T.LATTICE_T) : new THREE.BoxGeometry(len, T.LATTICE_T, T.LATTICE_T), 'WOOD_LATTICE'); } return k; };
  const panes = new Map(), paneGeo = (w, h) => { const k = `${w.toFixed(3)}|${h.toFixed(3)}`; if (!panes.has(k)) panes.set(k, new THREE.PlaneGeometry(w, h)); return panes.get(k); };
  /** 띠살 창호 한 짝. 살 배치는 본편의 HANJI_LATTICE 를 그대로 쓴다(찢어지는 무늬가 살을 따라가야 한다) */
  function paper(id, P, u, y, w, W, H, out = 1) {
    const p = P(u, y, w), ry = P.ry; A.mesh(`${id}_hanji`, 'HANJI', paneGeo(W, H), p.x, p.y, p.z, { ry, collide: false }); A.mesh(`${id}_hanji_col`, 'HANJI', boxGeo(W, H, T.HANJI_T), p.x, p.y, p.z, { ry, visible: false });
    const n = hanjiLatticeCount(W), off = out * (T.LATTICE_T / 2 + 0.004); for (let i = 1; i <= n; i++) { const q = P(u - W / 2 + (W / (n + 1)) * i, y, w + off); A.place(latKey(H, true), q.x, q.y, q.z, 0, ry, 0); }
    for (const f of HANJI_LATTICE.bands) { const q = P(u, y + f * H, w + off); A.place(latKey(W, false), q.x, q.y, q.z, 0, ry, 0); }
    const fr = 0.055, e = (a, b, c, d) => plank('TIMBER', P(u + a, y + b, w + off), P(u + c, y + d, w + off), fr, 0.05, a === c ? P(1, 0, 0).sub(P(0, 0, 0)) : UP);
    e(-W / 2, -H / 2 - 0.03, -W / 2, H / 2 + 0.03); e(W / 2, -H / 2 - 0.03, W / 2, H / 2 + 0.03); e(-W / 2, -H / 2, W / 2, -H / 2); e(-W / 2, H / 2, W / 2, H / 2);
  }

  /* ---------------------------------------------------------------- 초가집 */
  /**
   * 한 채. bays: [칸 이름, 너비]. kitchen 부엌(앞뒤로 뚫려 지나갈 수 있다) · room 방(창호문) · maru 대청(앞이 트이고 뒤창이 열려 있다) · store 광(널벽)
   * 앞은 +w. 툇마루(porch)는 부엌을 뺀 칸에 붙는다
   */
  function house({ x, z, ry = 0, bays, dep = 3.0, porch = 0.85, base = 0.30, tall = 2.3, mat = 'THATCH', rise = null, tile = false, plaster = false, hang = null, chimney = 1, gourds = 0 }) {
    const id = `ch${serial++}`, P = frame(x, z, ry), L = bays.reduce((s, b) => s + b[1], 0), hd = dep / 2, top = base + tall, f = base + 0.34, mud = plaster ? 'PLASTER' : 'MUD', tw = T.SIMBYEOK_T + 0.02, tone = gray(0.88, 1.08), wood = () => gray(0.8, 1.1);
    const uAxis = P(1, 0, 0).sub(P(0, 0, 0)), band = plaster ? base + 0.62 : base + 0.48;
    /** 흙벽 한 조각. along 'u' 면 길이 방향 벽, 'w' 면 깊이 방향 벽. 아랫도리는 돌을 박은 화방벽 */
    const mudWall = (along, a, b, at, y0, y1) => {
      if (b - a < 0.04 || y1 - y0 < 0.04) return; const c = (a + b) / 2, l = b - a, put1 = (s, m, lo, hi, th) => { if (hi - lo < 0.03) return; const p = along === 'u' ? P(c, (lo + hi) / 2, at) : P(at, (lo + hi) / 2, c); both(s, m, p, along === 'u' ? l : th, hi - lo, along === 'u' ? th : l, ry, m === 'GRANITE_WALL' ? null : tone); };
      put1('GRANITE', 'GRANITE_WALL', y0, Math.min(band, y1), tw + 0.07); put1('EARTH_WALL', mud, Math.max(band, y0), y1, tw);
    };
    /** 뚫린 자리 하나를 남긴 앞뒤 벽 */
    const holed = (a, b, at, h0, h1, y0, y1, floor = 0) => { mudWall('u', a, h0, at, floor, top); mudWall('u', h1, b, at, floor, top); mudWall('u', h0, h1, at, y1, top); if (y0 > floor + 0.03) mudWall('u', h0, h1, at, floor, y0); };
    const post = (u, w, r, y0, y1, surf = true) => { block('TIMBER', P(u, (y0 + y1) / 2, w), r, y1 - y0, r, ry, wood()); if (surf) solid('WOOD_COLUMN', P(u, (y0 + y1) / 2, w), r, y1 - y0, r, ry); };
    const beam = (a, b, y, w, r = 0.075) => rod('TIMBER', P(a, y, w), P(b, y, w), r, 8);
    const leaf = (u, w, W, H, y0, open) => { const q = P(u, y0 + H / 2, w), c = Math.cos(open), s = Math.sin(open), m = P(u + W / 2 * c, y0 + H / 2, w + W / 2 * s), a = ry - open; for (let k = 0; k < Math.round(Math.abs(W) / 0.17); k++) { const n = Math.round(Math.abs(W) / 0.17), g = (k + 0.5) / n * W, e = P(u + g * c, 0, w + g * s); plank('WOOD_PLANK', e.clone().setY(y0 + rnd(0, 0.02)), e.clone().setY(y0 + H), Math.abs(W) / n - 0.006, 0.032, P(c, 0, s).sub(P(0, 0, 0))); } for (const yy of [0.28, H - 0.28]) plank('TIMBER', P(u, y0 + yy, w + 0.03 * Math.sign(s || 1)), P(u + W * c, y0 + yy, w + W * s + 0.03 * Math.sign(s || 1)), 0.09, 0.03, UP); solid('WOOD_PLANK', m, Math.abs(W), H, 0.04, a); return q; };

    let u = -L / 2; const edge = [u]; let run = null; const plats = [];
    bays.forEach(([kind, bw], i) => {
      const a = u, b = u + bw, c = (a + b) / 2; edge.push(b); u = b; const low = kind === 'kitchen';
      if (!low) { if (run) run[1] = b; else plats.push(run = [a, b]); } else run = null;
      if (kind === 'kitchen') {
        holed(a, b, hd, c - 0.66, c + 0.66, 0, 2.06); holed(a, b, -hd, c - 0.52, c + 0.52, 0, 2.02);
        leaf(c - 0.66, hd + 0.04, 0.62, 1.96, 0.04, 1.9); leaf(c + 0.66, hd + 0.04, -0.62, 1.96, 0.04, -1.75); leaf(c - 0.52, -hd - 0.04, 0.98, 1.94, 0.04, -1.85);
        for (const [e, w0] of [[0.66, hd], [0.52, -hd]]) { for (const s of [-1, 1]) post(c + s * (e + 0.05), w0, 0.12, 0, 2.1, false); plank('TIMBER', P(c - e - 0.1, 2.08, w0), P(c + e + 0.1, 2.08, w0), 0.12, 0.14, UP); }
        const s = i === 0 ? 1 : -1, wx = s > 0 ? b - 0.42 : a + 0.42; both('EARTH_WALL', 'MUD', P(wx, 0.26, -0.1), 0.68, 0.52, dep - 1.1, ry, gray(0.5, 0.6)); // 부뚜막과 가마솥
        for (const w of [-0.55, 0.35]) { const p = P(wx, 0.50, w); K.put(batch('pot', () => lathe([[0, 0], [0.18, 0.0], [0.27, 0.05], [0.30, 0.10], [0.31, 0.11], [0.20, 0.16], [0.05, 0.19], [0.045, 0.23], [0, 0.23]], 20), 'IRON'), K.at(p.x, p.y, p.z, 0, w < 0 ? 0.85 : 1)); }
        rooms.push({ p: P(c, 1.7, 0), i: 0.55 });
      } else if (kind === 'room') {
        const W = Math.min(bw - 0.75, 1.36), y0 = f + 0.10, y1 = f + 1.56, two = W > 1.0, w1 = two ? W / 2 - 0.02 : W; holed(a, b, hd, c - W / 2, c + W / 2, y0, y1, base);
        for (let k = 0; k < (two ? 2 : 1); k++) paper(`${id}_${i}_${k}`, P, two ? c + (k - 0.5) * (W / 2) : c, (y0 + y1) / 2, hd, w1, y1 - y0);
        for (const s of [-1, 1]) plank('TIMBER', P(c + s * (W / 2 + 0.045), y0 - 0.08, hd), P(c + s * (W / 2 + 0.045), y1 + 0.08, hd), 0.09, 0.17, uAxis); for (const y of [y0 - 0.05, y1 + 0.05]) plank('TIMBER', P(c - W / 2 - 0.1, y, hd), P(c + W / 2 + 0.1, y, hd), 0.10, 0.17, UP);
        const sw = 0.66, sy = 1.55 + base * 0.3; holed(a, b, -hd, c - sw / 2, c + sw / 2, sy - 0.24, sy + 0.24, base); paper(`${id}_${i}_b`, P, c, sy, -hd, sw, 0.48, -1);
        rooms.push({ p: P(c, f + 0.9, 0), i: R() < 0.78 ? 1.35 : 0 });
        if (porch) { const s = P(c, base + 0.09, hd + porch + 0.17); both('GRANITE', 'GRANITE', s, 0.8, 0.18, 0.34, ry + rnd(-0.05, 0.05)); for (const k of [-0.13, 0.13]) block('STRAW', P(c + k, base + 0.21, hd + porch + 0.17), 0.09, 0.06, 0.25, ry + rnd(-0.2, 0.2)); } // 댓돌과 짚신
      } else if (kind === 'maru') {
        const y0 = f + 0.42, y1 = f + 1.35, w2 = 0.5; for (const [p, q, lo, hi] of [[a, c - w2, f - 0.2, top], [c + w2, b, f - 0.2, top], [c - w2, c + w2, f - 0.2, y0], [c - w2, c + w2, y1, top]]) { both('WOOD_PLANK', 'WOOD_PLANK', P((p + q) / 2, (lo + hi) / 2, -hd), q - p, hi - lo, T.PANBYEOK_T, ry, gray(0.75, 0.95)); }
        for (const s of [-1, 1]) leaf(c + s * w2, -hd - 0.03, -s * 0.49, y1 - y0, y0, s * 1.95);
        for (const y of [f + 0.38, y1 + 0.04]) plank('TIMBER', P(a, y, -hd), P(b, y, -hd), 0.1, 0.1, UP);
      } else { // 광
        const y = f - 0.1; both('WOOD_PLANK', 'WOOD_PLANK', P(c, (y + top) / 2, hd), bw - 0.1, top - y, T.PANBYEOK_T, ry, gray(0.7, 0.95)); mudWall('u', a, b, hd, base, y); mudWall('u', a, b, -hd, base, top);
        const n = Math.round(bw / 0.2); for (let k = 0; k <= n; k++) { const g = P(a + 0.05 + (bw - 0.1) * k / n, 0, hd + 0.028); plank('WOOD_PLANK', g.clone().setY(y), g.clone().setY(top), 0.035, 0.018, uAxis); } for (const yy of [y + 0.35, y + 1.15, top - 0.2]) plank('TIMBER', P(a, yy, hd + 0.04), P(b, yy, hd + 0.04), 0.1, 0.05, UP);
      }
    });
    // 칸막이와 옆벽: 대청 쪽은 트지 않는다
    edge.forEach((e, i) => { mudWall('w', -hd, hd, e, 0, i === 0 || i === edge.length - 1 ? top - 0.05 : top + 0.15); for (const w of [-hd, hd]) post(e, w, 0.17, 0, top); if (porch && i > 0 && i < edge.length && !(bays[i - 1]?.[0] === 'kitchen' && (!bays[i] || bays[i][0] === 'kitchen'))) { const q = P(e, 0, hd + porch - 0.08); block('GRANITE', P(e, base + 0.05, hd + porch - 0.08), 0.26, 0.16, 0.26, ry + 0.3); rod('TIMBER', q.clone().setY(base + 0.1), q.clone().setY(top - 0.02), 0.07, 9, 0.92); drum('WOOD_COLUMN', q.x, base, q.z, 0.065, tall, 8); } });
    if (porch && bays[0][0] !== 'kitchen') { const q = P(edge[0], 0, hd + porch - 0.08); rod('TIMBER', q.clone().setY(base), q.clone().setY(top - 0.02), 0.07, 9, 0.92); drum('WOOD_COLUMN', q.x, base, q.z, 0.065, tall, 8); }
    for (const [a, b] of plats) { // 죽담(막돌 기단)과 툇마루
      const w0 = -hd - 0.35, w1 = hd + porch + 0.42, c = (a + b) / 2, l = b - a + 0.5; both('GRANITE', 'GRANITE_WALL', P(c, base / 2, (w0 + w1) / 2), l, base, w1 - w0, ry); block('MUD', P(c, base + 0.004, (w0 + w1) / 2), l - 0.16, 0.02, w1 - w0 - 0.16, ry, tone);
      if (!porch) continue; const n = 4, deep = bays.some((q) => q[0] === 'maru'); for (let k = 0; k < n; k++) { const w = hd + 0.02 + (k + 0.5) * (porch - 0.04) / n; plank('WOOD_PLANK', P(a - 0.04, f - 0.02, w), P(b + 0.04, f - 0.02 + rnd(-0.004, 0.004), w), (porch - 0.04) / n - 0.012, 0.04, P(0, 0, 1).sub(P(0, 0, 0))); }
      solid('WOOD_PLANK', P(c, f - 0.02, hd + porch / 2), b - a + 0.08, 0.04, porch, ry); plank('TIMBER', P(a - 0.05, f - 0.10, hd + porch - 0.02), P(b + 0.05, f - 0.10, hd + porch - 0.02), 0.13, 0.07, UP); if (!deep) continue;
      let v = -L / 2; for (const [kind, bw] of bays) { if (kind === 'maru') { const m = Math.round(dep / 0.26); for (let k = 0; k < m; k++) plank('WOOD_PLANK', P(v + 0.08, f - 0.02, -hd + (k + 0.5) * dep / m), P(v + bw - 0.08, f - 0.02, -hd + (k + 0.5) * dep / m), dep / m - 0.012, 0.04, P(0, 0, 1).sub(P(0, 0, 0))); solid('WOOD_PLANK', P(v + bw / 2, f - 0.02, 0), bw, 0.04, dep, ry); } v += bw; }
    }
    for (const w of [-hd, hd]) beam(-L / 2 - 0.35, L / 2 + 0.35, top + 0.03, w, 0.09); if (porch) beam(-L / 2 - 0.3, L / 2 + 0.3, top - 0.04, hd + porch - 0.08, 0.075);
    plank('TIMBER', P(-L / 2, 1.42 + base, -hd - 0.065), P(L / 2, 1.42 + base, -hd - 0.065), 0.1, 0.03, UP);
    const dt = dep + porch, wc = porch / 2; let roofY = null;
    if (tile) addGable(id, x, z, ry, L, dt, top + 0.18, top + 0.18 + dt * 0.33, wc);
    else {
      const rs = rise ?? (dt / 2 + 0.7) * 0.62, ey = top - 0.12; roofY = thatch({ P, w0: wc, len: L, dep: dt, eaveY: ey, rise: rs, mat });
      const n = Math.round((L + 0.6) / 0.42); for (let k = 0; k <= n; k++) for (const s of [-1, 1]) { const e = -L / 2 - 0.3 + (L + 0.6) * k / n, w = s > 0 ? hd + porch : -hd; rod(R() < 0.4 ? 'TWIG' : 'TIMBER', P(e, top + 0.30, w - s * 0.55), P(e + rnd(-0.04, 0.04), ey - 0.20, w + s * 0.60), 0.036, 6, 0.85); } // 서까래
      for (let k = 0; k < gourds; k++) { const e = rnd(-L * 0.36, L * 0.36), w = wc + rnd(0.5, dt * 0.42), y = roofY(e, w), s = rnd(0.13, 0.2), p = P(e, y + s * 0.62, w); K.put(batch('gourd', () => lathe([[0, -0.9], [0.55, -0.86], [0.95, -0.45], [1.0, 0], [0.82, 0.5], [0.42, 0.84], [0.14, 0.95], [0.06, 1.12], [0, 1.14]], 18), 'GOURD'), K.at(p.x, p.y, p.z, rnd(0, 6), s, rnd(-0.4, 0.4), rnd(-0.4, 0.4)), gray(0.85, 1.1)); }
    }
    if (chimney) { const q = P(-L / 2 - 0.75, 0, -hd + 0.3), h = 1.7; both('EARTH_WALL', 'GRANITE_WALL', q.clone().setY(h * 0.35), 0.52, h * 0.7, 0.52, ry); both('EARTH_WALL', 'MUD', q.clone().setY(h * 0.85), 0.42, h * 0.32, 0.42, ry, gray(0.7, 0.9)); K.put(batch('jar', K.jar, 'JAR'), K.at(q.x, h * 1.0, q.z, 0, 0.5)); }
    if (hang) hangings(P, -L / 2 + 0.4, L / 2 - 0.4, top - 0.14, hd + porch - 0.32, hang);
    return { P, L, hd, porch, top, base, f, id, roofY };
  }

  /** 처마 밑에 매단 것: 메주, 시래기, 옥수수 */
  function hangings(P, a, b, y, w, kinds) {
    beamThin(P, a, b, y, w); let u = a + 0.2, i = 0; while (u < b - 0.2) {
      const k = kinds[Math.floor(R() * kinds.length)], n = 3 + Math.floor(R() * 5); for (let j = 0; j < n && u < b - 0.15; j++, i++) {
        const p = P(u, y, w); if (k === 'meju') { const d = rnd(0.24, 0.42); rod('ROPE', p, p.clone().setY(y - d), 0.009, 4); K.box('MEJU', p.x, y - d - 0.1, p.z, 0.15, 0.19, 0.2, P.ry + rnd(-0.3, 0.3), 0, rnd(-0.08, 0.08), gray(0.8, 1.15)); u += 0.27; }
        else if (k === 'corn') { for (let m = 0; m < 4; m++) { const h = y - 0.10 - m * 0.13; rod('CORN', V(p.x, h, p.z), V(p.x + rnd(-0.05, 0.05), h - 0.17, p.z + rnd(-0.05, 0.05)), 0.028, 7, 0.6); } rod('STRAW', p, p.clone().setY(y - 0.12), 0.03, 6, 0.5); u += 0.11; }
        else { const d = rnd(0.40, 0.68); rod(R() < 0.45 ? 'STRAW' : 'GREENS', p.clone().add(V(rnd(-0.03, 0.03), -d, rnd(-0.03, 0.03))), p, rnd(0.05, 0.08), 6, 0.3); u += 0.15; }
      } u += rnd(0.3, 0.9);
    }
  }
  const beamThin = (P, a, b, y, w) => rod('TIMBER', P(a, y, w), P(b, y, w), 0.028, 7);

  /* ---------------------------------------------------------------- 기와 맞배 (시전 행랑, 기와집) */
  A.defineInstanced('tile', tileGeometry(), 'ROOF_TILE', { collide: false, shadow: false, matKey: A.mats.ROOF_TILE_UV ? 'ROOF_TILE_UV' : null });
  A.defineInstanced('rafter', rafterGeometry(2.6), 'WOOD_COLUMN', { collide: true });
  /** 본편의 맞배지붕은 축에 나란한 집만 짓는다: ry 는 90도 단위여야 한다 */
  function addGable(id, x, z, ry, len, span, eaveY, ridgeY, shift = 0, over = 1.0) {
    const q = Math.round(ry / (Math.PI / 2)), alongX = q % 2 === 0, P = frame(x, z, q * Math.PI / 2), c = P(0, 0, shift);
    addGableRoof(A, { namePrefix: id, cx: c.x, cz: c.z, axis: alongX ? 'x' : 'z', ridgeLen: len, span, eaveY, ridgeY, overhangSide: over, overhangEnd: 0.55, segments: 3 });
  }

  /** 시전 행랑 한 동. 앞이 +z. bays: open 열린 가게 · pass 뒷문까지 뚫린 가게 · shut 빈지문을 닫은 가게 */
  function shops({ x0, x1, z, dep = 4.6, bays, goods = [], flip = false }) {
    const id = `sh${serial++}`, L = x1 - x0, bw = L / bays.length, P = frame((x0 + x1) / 2, z, flip ? Math.PI : 0), ry = P.ry, hd = dep / 2, base = 0.22, top = 2.95, U = P(1, 0, 0).sub(P(0, 0, 0)), tone = gray(0.95, 1.08), out = [];
    both('GRANITE', 'GRANITE_BLOCK', P(0, base / 2, 0.05), L + 0.3, base, dep + 0.5, ry); block('MUD', P(0, base + 0.004, 0), L - 0.1, 0.02, dep - 0.1, ry, gray(0.6, 0.7));
    const mud = (along, a, b, at, y0, y1) => { if (b - a < 0.04 || y1 - y0 < 0.04) return; const c = (a + b) / 2, l = b - a, one = (s, m, lo, hi, th) => { if (hi - lo < 0.03) return; both(s, m, along === 'u' ? P(c, (lo + hi) / 2, at) : P(at, (lo + hi) / 2, c), along === 'u' ? l : th, hi - lo, along === 'u' ? th : l, ry, m === 'PLASTER' ? tone : null); }; one('GRANITE', 'GRANITE_WALL', y0, Math.min(0.85, y1), 0.2); one('EARTH_WALL', 'PLASTER', Math.max(0.85, y0), y1, 0.12); };
    const post = (u, w) => { block('TIMBER', P(u, (base + top) / 2, w), 0.2, top - base, 0.2, ry, gray(0.8, 1.05)); solid('WOOD_COLUMN', P(u, (base + top) / 2, w), 0.2, top - base, 0.2, ry); };
    for (let i = 0; i <= bays.length; i++) { const u = -L / 2 + i * bw; post(u, hd); post(u, -hd); if (i === 0 || i === bays.length) mud('w', -hd, hd, u, base, top + 0.2); else if ((i * 7 + serial) % 3) { both('WOOD_PLANK', 'WOOD_PLANK', P(u, (base + top) / 2, -0.35), T.PANBYEOK_T, top - base, dep - 0.9, ry, gray(0.7, 0.9)); } }
    bays.forEach((kind, i) => {
      const a = -L / 2 + i * bw + 0.1, b = a + bw - 0.2, c = (a + b) / 2;
      if (kind === 'pass') { mud('u', a, c - 0.6, -hd, base, top + 0.1); mud('u', c + 0.6, b, -hd, base, top + 0.1); mud('u', c - 0.6, c + 0.6, -hd, base + 2.06, top + 0.1); for (const s of [-1, 1]) plank('TIMBER', P(c + s * 0.64, base, -hd), P(c + s * 0.64, base + 2.1, -hd), 0.1, 0.18, U); plank('TIMBER', P(c - 0.7, base + 2.1, -hd), P(c + 0.7, base + 2.1, -hd), 0.12, 0.18, UP); }
      else { mud('u', a, b, -hd, base, top + 0.1); plank('TIMBER', P(a, 1.9, -hd - 0.07), P(b, 1.9, -hd - 0.07), 0.1, 0.04, UP); }
      if (kind === 'shut') { const n = Math.round((b - a) / 0.27); for (let k = 0; k < n; k++) { const g = P(a + (b - a) * (k + 0.5) / n, 0, hd - 0.02 + rnd(-0.006, 0.006)); plank('WOOD_PLANK', g.clone().setY(base + 0.12), g.clone().setY(top - 0.32), (b - a) / n - 0.008, 0.034, U); } solid('WOOD_PLANK', P(c, (base + top - 0.2) / 2, hd - 0.02), b - a, top - base - 0.2, T.PANBYEOK_T, ry); plank('TIMBER', P(a, 1.25, hd + 0.03), P(b, 1.25, hd + 0.03), 0.11, 0.05, UP); }
      else { // 좌판: 앞으로 기운 널. 앉으면 몸을 가리지만 총탄은 지난다
        const w1 = kind === 'pass' ? 0.55 * bw : b - a - 0.2, u0 = kind === 'pass' ? a + w1 / 2 : c, y = 0.86; both('WOOD_PLANK', 'WOOD_PLANK', P(u0, y, hd - 0.42), w1, 0.045, 0.95, ry, gray(0.9, 1.1), 0.10); both('WOOD_PLANK', 'WOOD_PLANK', P(u0, (base + y) / 2, hd + 0.0), w1, y - base - 0.02, 0.04, ry, gray(0.75, 1.0)); for (const s of [-1, 1]) block('TIMBER', P(u0 + s * (w1 / 2 - 0.05), (base + y) / 2, hd - 0.82), 0.08, y - base, 0.08, ry);
        out.push({ P, u: u0, y: y + 0.03, w: hd - 0.42, W: w1, D: 0.85, back: P(c, 0, -hd + 0.45), kind: goods[out.length % Math.max(1, goods.length)] });
        rooms.push({ p: P(c, 2.0, 0), i: 0.7 });
      }
      plank('TIMBER', P(a - 0.1, top - 0.12, hd), P(b + 0.1, top - 0.12, hd), 0.26, 0.15, UP);
    });
    plank('TIMBER', P(-L / 2, top - 0.1, -hd), P(L / 2, top - 0.1, -hd), 0.2, 0.15, UP);
    addGable(id, (x0 + x1) / 2, z, 0, L, dep, top + 0.16, top + 1.62, 0, 1.1);
    return out;
  }

  /** 울 밖의 먼 집: 들어갈 수 없는 몸과 지붕만 */
  function hut(x, z, ry, len = 8, dep = 3.6, mat = 'THATCH_OLD') {
    const P = frame(x, z, ry), h = 2.4; both('EARTH_WALL', 'MUD', P(0, h / 2, 0), len, h, dep, ry, gray(0.8, 1.05)); thatch({ P, len, dep, eaveY: 2.35, rise: dep * 0.42, mat, ropes: false, courses: 4, M: 40, hair: false });
  }

  function finish() {
    let tris = 0; for (const [k, list] of bag) { const [mat, , , sh] = k.split('|'), g = mergeGeometries(list.map((q) => { const n = q.index ? q.toNonIndexed() : q; for (const a of Object.keys(n.attributes)) if (a !== 'position' && a !== 'normal') n.deleteAttribute(a); return n; })), m = new THREE.Mesh(g, K.matOf(mat)); m.name = `look_ch_${k}`; m.castShadow = sh === '1'; m.receiveShadow = true; K.group.add(m); tris += g.attributes.position.count / 3; }
    return tris;
  }
  return { solids, ao, rooms, gable: addGable, solid, solidGeo, drum, both, block, paint, sweep, trail, thatch, wall, hedge, brushGate, paper, house, hangings, shops, hut, finish, clamp };
}
