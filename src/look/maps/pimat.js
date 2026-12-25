/**
 * src/look/maps/pimat.js: 피맛골과 초가 골목 (look/trial1, ?map=pimat).
 *
 * 남쪽 끝 z 34~43 이 운종가(큰길), z 28~33 이 시전 행랑, 그 뒤 z 25~28 이 말을 피해 다니던 좁은 골목(피맛골)이다. 북으로 술집과 국밥집,
 * 초가 마당들, 우물터, 북쪽 끝 z -43~-36 이 뒷길이다. 골목은 2.5 m 안팎이고 줄마다 어긋나 멀리 보이지 않는다.
 * buildWorld 는 본편의 level.js 와 같은 것을 돌려주고, 소품(props)까지 한 번에 짓는다. 좌표는 x 동쪽 +, z 남쪽 +.
 */
import * as THREE from 'three';
import { Assembler, makeMaterials } from '../../world/kit.js';
import { V, lcg, createParts } from '../parts.js';
import { createChoga, frame } from './choga.js';

const PI = Math.PI, H = PI / 2;

export function buildWorld(scene, physics, materials = null) {
  const spare = {}, mats = materials?.mats ?? new Proxy(makeMaterials(), { get: (t, k) => t[k] ?? (typeof k === 'string' ? (spare[k] ??= new THREE.MeshBasicMaterial({ name: k })) : undefined) });
  const A = new Assembler(scene, physics, mats, materials?.matOf); A.group.name = 'pimat';
  const K = createParts(mats, 20261226, 'TWIG'); K.matOf = (k) => { if (!mats[k]) throw new Error(`룩 재질 없음: ${k}`); return mats[k]; };
  const C = createChoga({ A, physics, K }), { R, rnd, put, batch, at, rod, plank, lathe, gray, box, slab, rock, lamp, line, cloth } = K, { both, block, solid, drum, wall, hedge, brushGate, shops, hut, thatch, hangings } = C;
  /** 집마다 처마 끝에 등 하나. 등이 없으면 밤 마당이 안 보인다 */
  const house = (o) => { const h = C.house(o); if (o.z < 20 && o.porch !== 0) lamp(h.P((o.x * 7.3 | 0) % 2 ? h.L * 0.26 : -h.L * 0.22, 2.06, h.hd + h.porch + 0.26), 1.05); return h; };

  /* ================================================================ 땅 */
  A.box('ground', 'PACKED_DIRT', 200, 1, 200, 0, -0.5, 0, { shadow: false });

  /* ================================================================ 소품 (충돌체 포함) */
  const jarAt = (x, z, s) => { const g = rnd(0.7, 1.15); put(batch('jar2', K.jar2, 'JAR'), at(x, 0.02, z, rnd(0, 6), s), new THREE.Color(g, g * 0.97, g * 0.94)); if (s > 0.6) drum('ROOF_TILE', x, 0, z, 0.29 * s, 0.8 * s, 9); };
  /** 장독대: 막돌 단 위에 옹기를 크기대로 */
  const jars = (x, z, ry, n = 7) => { const P = frame(x, z, ry); for (let i = 0; i < n; i++) { const row = i < Math.ceil(n * 0.55) ? 0 : 1, k = row ? i - Math.ceil(n * 0.55) : i, p = P((k - 1.2) * 0.72 + row * 0.3 + rnd(-0.05, 0.05), 0, row * 0.62 + rnd(-0.05, 0.05)); jarAt(p.x, p.z, row ? rnd(0.55, 0.8) : rnd(0.95, 1.3)); } for (let i = 0; i < 9; i++) { const p = P(-1.3 + i * 0.36, 0, 1.12 + rnd(-0.05, 0.05)); stone(p.x, p.z, rnd(0.14, 0.22)); } };
  const stone = (x, z, s, y = 0) => put(batch(`rock${Math.floor(R() * 3)}`, rock(5 + Math.floor(R() * 3)), 'GRANITE'), at(x, y + s * 0.2, z, rnd(0, 6), s), gray(0.65, 1.0));
  const sacksAt = (x, z, ry, rows) => { K.sacks(x, z, ry, rows); const P = frame(x, z, ry); rows.forEach((n, j) => solid('THATCH', P(0, 0.205 + j * 0.355, 0), n * 0.86, 0.36, 0.42, ry)); };
  /** 처마 밑 장작 */
  const logs = (x, z, ry, L, h) => { const P = frame(x, z, ry); for (let y = 0.085, r = 0; y < h; y += 0.142, r++) for (let u = -L / 2 + (r % 2) * 0.08; u < L / 2; u += 0.163) { const rr = rnd(0.062, 0.083), w = rnd(-0.045, 0.045); rod(R() < 0.35 ? 'TIMBER' : 'TWIG', P(u + rnd(-0.01, 0.01), y, w - 0.31), P(u + rnd(-0.02, 0.02), y, w + 0.31), rr, 7); } for (const u of [-L / 2 - 0.12, L / 2 + 0.06]) rod('TIMBER', P(u, 0, 0.2), P(u, h + 0.2, 0.2), 0.045, 7); solid('WOOD_COLUMN', P(0, h / 2, 0), L, h, 0.6, ry); };
  /** 낟가리: 볏단을 둥글게 쌓고 주저리를 씌웠다 */
  const stack = (x, z, r = 1.25, h = 2.5) => { const n = 9, pts = [[0, 0], [r * 0.92, 0]]; for (let i = 0; i < n; i++) { const t = i / (n - 1), q = r * (t < 0.55 ? 0.94 + 0.12 * Math.sin(t * 3.2) : (1 - (t - 0.55) / 0.45) ** 0.75 * 1.06) + 0.03; pts.push([Math.max(q, 0.05), h * (t * 0.98 + 0.02)], [Math.max(q * 0.965, 0.03), h * (t * 0.98 + 0.045)]); } pts.push([0, h * 1.09]); const g = lathe(pts, 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.018 * Math.sin(a * 3 + p.getY(i) * 0.6 + x) + 0.008 * Math.sin(a * 9 + p.getY(i) * 1.1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); g.translate(x, 0, z); C.paint('THATCH_NEW', g); drum('THATCH', x, 0, z, r * 0.95, h * 0.72, 12); for (let i = 0; i < 60; i++) { const a = rnd(0, 6.28), y = rnd(0.1, h * 0.55), q = V(x + r * 0.97 * Math.cos(a), y, z + r * 0.97 * Math.sin(a)); rod('STRAW', q, q.clone().add(V(Math.cos(a) * 0.1, -rnd(0.05, 0.25), Math.sin(a) * 0.1)), 0.008, 3, 0.4); } };
  /** 평상과 소반 */
  const deck = (x, z, ry, w = 2.0, d = 1.5, set = true) => { const P = frame(x, z, ry), n = Math.round(d / 0.2); for (let i = 0; i < n; i++) { const k = -d / 2 + (i + 0.5) * d / n; plank('WOOD_PLANK', P(-w / 2, 0.42, k), P(w / 2, 0.42, k), d / n - 0.012, 0.04, P(0, 0, 1).sub(P(0, 0, 0))); } for (const s of [-1, 1]) { plank('TIMBER', P(-w / 2, 0.35, s * (d / 2 - 0.05)), P(w / 2, 0.35, s * (d / 2 - 0.05)), 0.1, 0.07, V(0, 1, 0)); for (const u of [-1, 1]) block('TIMBER', P(u * (w / 2 - 0.1), 0.17, s * (d / 2 - 0.1)), 0.1, 0.34, 0.1, ry); } solid('WOOD_PLANK', P(0, 0.42, 0), w, 0.045, d, ry); if (set) { const q = P(rnd(-0.2, 0.2), 0.44, 0); table(q.x, q.y, q.z); for (const s of [-1, 1]) { const c = P(s * 0.62, 0.455, rnd(-0.1, 0.1)); block('STRAW', c, 0.52, 0.03, 0.52, ry + rnd(-0.2, 0.2)); } } };
  /** 소반: 상, 술병, 사발 */
  const table = (x, y, z) => { put(batch('soban', () => lathe([[0, 0.21], [0.23, 0.21], [0.245, 0.235], [0.225, 0.235], [0.22, 0.225], [0, 0.225]], 12), 'WOOD_LATTICE'), at(x, y, z)); for (let k = 0; k < 4; k++) { const a = k * H + 0.4; rod('WOOD_LATTICE', V(x + 0.18 * Math.cos(a), y, z + 0.18 * Math.sin(a)), V(x + 0.15 * Math.cos(a), y + 0.21, z + 0.15 * Math.sin(a)), 0.013, 6); } bottle(x + 0.07, y + 0.225, z - 0.05); for (const [a, b] of [[-0.09, 0.05], [0.02, 0.1], [-0.05, -0.1]]) put(batch('bowl2', () => lathe([[0, 0.005], [0.03, 0], [0.034, 0.012], [0.058, 0.045], [0.054, 0.046], [0.03, 0.018], [0, 0.014]], 16), 'PORCELAIN', { shadow: false }), at(x + a, y + 0.225, z + b)); };
  const bottle = (x, y, z, s = 1) => put(batch('bottle', () => lathe([[0, 0], [0.045, 0], [0.075, 0.05], [0.078, 0.10], [0.05, 0.16], [0.02, 0.20], [0.018, 0.25], [0.03, 0.27], [0, 0.265]], 16), 'JAR'), at(x, y, z, 0, s), gray(1.4, 2.4));
  /** 멍석에 널어 말리는 붉은 고추 */
  const peppers = (x, z, ry, w = 2.3, d = 1.5) => { const P = frame(x, z, ry); block('STRAW', P(0, 0.018, 0), w, 0.03, d, ry); for (const s of [-1, 1]) rod('ROPE', P(-w / 2, 0.03, s * d / 2), P(w / 2, 0.03, s * d / 2), 0.022, 6); for (let i = 0; i < 520; i++) { const u = rnd(-w * 0.44, w * 0.44), v = rnd(-d * 0.42, d * 0.42), a = rnd(0, 6.28), L = rnd(0.03, 0.055); rod('PEPPER', P(u, 0.045 + rnd(0, 0.02), v), P(u + L * Math.cos(a), 0.042 + rnd(0, 0.02), v + L * Math.sin(a)), 0.011, 5, 0.4); } };
  /** 기대 둔 지게와 사다리 */
  const jige = (x, z, ry) => { const P = frame(x, z, ry), J = (u, y, w) => P(u, y, -y * 0.24 + w); for (const s of [-1, 1]) { rod('TIMBER', J(s * 0.30, 0, 0), J(s * 0.11, 1.32, 0), 0.030, 7, 0.8); rod('TIMBER', J(s * 0.245, 0.42, 0), J(s * 0.26, 0.66, 0.62), 0.024, 6, 0.6); } for (const y of [0.30, 0.62, 0.95, 1.18]) rod('TIMBER', J(-0.30 + y * 0.14, y, 0), J(0.30 - y * 0.14, y, 0), 0.019, 6); for (let k = 0; k < 11; k++) rod('TWIG', J(-0.62 + rnd(-0.1, 0.1), 0.62 + (k % 4) * 0.075, 0.10 + (k % 3) * 0.13), J(0.62 + rnd(-0.1, 0.1), 0.60 + (k % 4) * 0.075, 0.12 + (k % 3) * 0.13), rnd(0.018, 0.032), 5, 0.6); };
  const ladder = (x, z, ry, L = 3.0) => { const P = frame(x, z, ry), q = (u, t) => P(u, t * L * 0.94, -t * L * 0.34); for (const s of [-0.21, 0.21]) rod('TIMBER', q(s, 0), q(s * 0.85, 1), 0.032, 7, 0.85); for (let k = 1; k < 10; k++) rod('TIMBER', q(-0.23, k * 0.1), q(0.23, k * 0.1), 0.019, 6); };
  const rolls = (x, z, ry, n = 3) => { const P = frame(x, z, ry); for (let i = 0; i < n; i++) { const L = rnd(1.5, 1.8), a = P(i * 0.3, 0.02, 0.35 + rnd(0, 0.1)), b = P(i * 0.3 + 0.05, L, 0.02); rod('STRAW', a, b, 0.115, 12); for (const t of [0.25, 0.75]) rod('ROPE', a.clone().lerp(b, t - 0.01), a.clone().lerp(b, t + 0.01), 0.122, 12); } };
  const hats = (P, w, list) => { for (const [u, y, s] of list) { const p = P(u, y, w); put(batch('hat', () => lathe([[1.0, 0.0], [0.96, 0.05], [0.5, 0.34], [0.08, 0.60], [0.0, 0.62]], 20), 'STRAW'), at(p.x, p.y, p.z, P.ry, s, H), gray(0.75, 1.05)); } };
  /** 빨랫줄 */
  let cl = 100; const laundry = (a, b, set) => { for (const p of [a, b]) rod('TIMBER', V(p[0], 0, p[1]), V(p[0], 2.3, p[1]), 0.035, 7); const p = V(a[0], 2.15, a[1]), q = V(b[0], 2.15, b[1]), g = (t) => p.clone().lerp(q, t).add(V(0, -1.2 * t * (1 - t), 0)); for (let k = 0; k < 14; k++) rod('ROPE', g(k / 14), g((k + 1) / 14), 0.008, 4); for (const [u0, u1, d, m] of set) cloth(p, q, u0, u1, d, m, cl++); };
  /** 말뚝과 멍석 차양의 노점 */
  const stall = (x, z, ry, w = 2.4, mat = 'COTTON') => { const P = frame(x, z, ry), d = 1.5; for (const s of [-1, 1]) { rod('TIMBER', P(s * w / 2, 0, d / 2), P(s * w / 2, 2.05, d / 2), 0.04, 7); rod('TIMBER', P(s * w / 2, 0, -d / 2), P(s * w / 2, 2.45, -d / 2), 0.04, 7); drum('WOOD_COLUMN', P(s * w / 2, 0, d / 2).x, 0, P(s * w / 2, 0, d / 2).z, 0.04, 2, 6); } const nx = 12, nz = 8, pos = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, p = P((u - 0.5) * (w + 0.5), 2.50 - 0.50 * v - 0.16 * 4 * u * (1 - u) * Math.sin(v * PI) - 0.03 * Math.sin(u * 14), (v - 0.5) * (d + 0.7)); pos.push(...p.toArray()); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, K.matOf(mat)); m.name = `look_cloth_${cl++}`; m.castShadow = m.receiveShadow = true; K.group.add(m); both('WOOD_PLANK', 'WOOD_PLANK', P(0, 0.72, 0.1), w - 0.3, 0.045, 1.0, ry, gray(0.85, 1.1), 0.08); both('WOOD_PLANK', 'WOOD_PLANK', P(0, 0.36, 0.55), w - 0.3, 0.68, 0.04, ry, gray(0.7, 0.95)); return { P, u: 0, y: 0.75, w: 0.1, W: w - 0.3, D: 0.95, back: P(0, 0, -0.55) }; };
  const cartAt = (x, z, ry) => { K.cart(x, z, ry); const P = frame(x, z, ry); solid('WOOD_PLANK', P(0, 0.86, 0), 2.3, 0.05, 1.2, ry); for (const s of [-1, 1]) { solid('WOOD_PLANK', P(0, 1.07, s * 0.6), 2.3, 0.34, 0.03, ry); solid('WOOD_COLUMN', P(0, 0.62, s * 0.72), 1.1, 1.1, 0.07, ry); } solid('THATCH', P(-0.45, 1.1, 0), 0.8, 0.45, 0.95, ry); };

  /** 상품: 피륙, 곡식, 옹기, 놋그릇, 짚신, 건어 */
  const DYE = ['SILK_RED', 'SILK_BLUE', 'COTTON', 'RAMIE', 'SILK_GOLD', 'COTTON', 'INDIGO'];
  function dress(s, kind) {
    const { P, u, y, w, W, D } = s, ry = P.ry, tray = (a, b, mat, g0, g1) => { const p = P(a, y, b); put(batch('tray', () => lathe([[0, 0], [0.17, 0], [0.22, 0.10], [0.205, 0.10], [0.16, 0.02], [0, 0.02]], 14), 'STRAW'), at(p.x, p.y, p.z, rnd(0, 6)), gray(0.8, 1.05)); put(batch(`heap_${mat}`, () => lathe([[0.18, 0], [0.15, 0.035], [0.08, 0.075], [0, 0.095]], 14), mat, { shadow: false }), at(p.x, p.y + 0.065, p.z), gray(g0, g1)); };
    if (kind === 'cloth') { for (let i = 0; i < W / 0.34 - 1; i++) for (let j = 0, n = 2 + Math.floor(R() * 4); j < n; j++) block(DYE[Math.floor(R() * DYE.length)], P(u - W / 2 + 0.25 + i * 0.34, y + 0.045 + j * 0.082, w + rnd(-0.05, 0.05)), 0.29, 0.078, 0.62, ry + rnd(-0.06, 0.06)); for (let i = 0; i < 3; i++) { const a = s.back.clone().add(P((i - 1) * 0.55, 2.35, 0)).sub(P(0, 0, 0)), b = a.clone().add(P(0.45, 0, 0)).sub(P(0, 0, 0)); cloth(a, b, 0, 1, rnd(1.0, 1.5), DYE[Math.floor(R() * DYE.length)], cl++); } }
    else if (kind === 'grain') for (let i = 0; i < W / 0.5 - 0.5; i++) for (const b of [-0.22, 0.24]) tray(u - W / 2 + 0.3 + i * 0.5, w + b, ['GRAIN', 'PEPPER', 'GREENS', 'MEJU', 'COTTON'][Math.floor(R() * 5)], 0.8, 1.15);
    else if (kind === 'pots') { for (let i = 0; i < W / 0.36 - 0.6; i++) for (const b of [-0.2, 0.2]) { const p = P(u - W / 2 + 0.22 + i * 0.36, y, w + b); if (R() < 0.5) bottle(p.x, p.y, p.z, rnd(1.0, 1.7)); else put(batch('jar', K.jar, 'JAR'), at(p.x, p.y, p.z, 0, rnd(0.3, 0.45)), gray(0.8, 1.5)); } for (let i = 0; i < 4; i++) { const p = s.back.clone().add(P((i - 1.5) * 0.62, 0, 0)).sub(P(0, 0, 0)); jarAt(p.x, p.z, rnd(0.8, 1.05)); } }
    else if (kind === 'brass') for (let i = 0; i < W / 0.26 - 0.6; i++) for (const b of [-0.28, 0, 0.26]) { const p = P(u - W / 2 + 0.18 + i * 0.26, y, w + b); put(batch('brass', () => lathe([[0, 0.006], [0.05, 0], [0.055, 0.015], [0.095, 0.07], [0.09, 0.072], [0.05, 0.025], [0, 0.02]], 18), 'BRONZE', { shadow: false }), at(p.x, p.y, p.z, 0, rnd(0.8, 1.25))); if (R() < 0.4) put(batch('brass', null, 'BRONZE'), at(p.x, p.y + 0.03, p.z)); }
    else if (kind === 'shoes') for (let i = 0; i < W / 0.26 - 0.6; i++) for (const b of [-0.28, 0.05, 0.36]) for (const k of [-0.05, 0.05]) block('STRAW', P(u - W / 2 + 0.2 + i * 0.26 + k, y + 0.035, w + b), 0.085, 0.055, 0.24, ry + rnd(-0.1, 0.1), gray(0.8, 1.1));
    else { const n = 14; rod('TIMBER', P(u - W / 2, 2.3, w + 0.2), P(u + W / 2, 2.3, w + 0.2), 0.02, 6); for (let i = 0; i < n; i++) { const p = P(u - W / 2 + 0.1 + i * (W - 0.2) / n, 2.28, w + 0.2); rod('ROPE', p, p.clone().add(V(0, -0.1, 0)), 0.006, 3); rod('FISH', p.clone().add(V(0, -0.40, 0)), p.clone().add(V(0, -0.1, 0)), rnd(0.03, 0.042), 6, 0.45); } for (let i = 0; i < W / 0.5 - 0.5; i++) tray(u - W / 2 + 0.3 + i * 0.5, w, 'FISH', 0.8, 1.2); }
  }

  /** 잎 진 나무. fruit 가 있으면 감나무 */
  function tree(x, z, h, seed, { fruit = 0, r0 = 0.03, spread = 0.62, depth = 5 } = {}) {
    const q = lcg(seed), r = (a, b) => a + (b - a) * q(), tips = [];
    const grow = (p, d, L, rad, k) => { const n = k > 2 ? 3 : 2; let o = p, e = d.clone(); for (let i = 0; i < n; i++) { e.add(V(r(-0.22, 0.22), r(-0.02, 0.14), r(-0.22, 0.22))).normalize(); const t = o.clone().addScaledVector(e, L / n); rod('TWIG', o, t, rad * (1 - 0.13 * i), k > 3 ? 11 : k > 1 ? 6 : 4, 0.87); o = t; } if (k <= 0) { tips.push(o); return; } const m = k > 3 ? 3 : 2 + (q() < 0.55 ? 1 : 0), a0 = r(0, 6.28); for (let i = 0; i < m; i++) { const a = a0 + (i / m) * 6.283 + r(-0.4, 0.4), s = spread * r(0.75, 1.25), side = V(Math.cos(a), 0, Math.sin(a)), dir = e.clone().multiplyScalar(Math.cos(s)).addScaledVector(side, Math.sin(s)).add(V(0, 0.12, 0)).normalize(); grow(o, dir, L * r(0.62, 0.84), rad * 0.62, k - 1); } };
    grow(V(x, -0.15, z), V(r(-0.08, 0.08), 1, r(-0.08, 0.08)), h * 0.34, h * r0, depth);
    drum('WOOD_COLUMN', x, 0, z, h * r0 * 0.95, h * 0.3, 10);
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + r(-0.2, 0.2), d = V(Math.cos(a), 0, Math.sin(a)); rod('TWIG', V(x, 0.28, z).addScaledVector(d, h * r0 * 0.6), V(x, -0.04, z).addScaledVector(d, h * r0 * 2.6), h * r0 * 0.36, 6, 0.4); }
    for (let i = 0; i < fruit && tips.length; i++) { const t = tips[Math.floor(q() * tips.length)].clone().add(V(r(-0.12, 0.12), -r(0.03, 0.12), r(-0.12, 0.12))); put(batch('fruit', () => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(1, 0.8, 1); return g; }, 'FRUIT'), at(t.x, t.y, t.z, r(0, 6), r(0.034, 0.046)), gray(0.85, 1.15)); }
    return tips;
  }

  /* ================================================================ 운종가와 시전 행랑 */
  const GOODS = ['cloth', 'grain', 'shoes', 'pots', 'fish', 'brass'];
  const rows = [
    { x0: -43.6, x1: -38.0, bays: ['open', 'shut'] }, { x0: -34.6, x1: -20.2, bays: ['open', 'pass', 'shut', 'open', 'open'] }, { x0: -16.6, x1: 0.6, bays: ['open', 'open', 'shut', 'pass', 'open', 'open'] },
    { x0: 4.2, x1: 19.4, bays: ['open', 'pass', 'open', 'shut', 'open'] }, { x0: 23.2, x1: 36.8, bays: ['shut', 'open', 'open', 'pass', 'open'] }, { x0: 40.2, x1: 43.6, bays: ['shut'] },
  ];
  let g = 0; for (const r of rows) for (const s of shops({ ...r, z: 30.4 })) { dress(s, GOODS[g++ % GOODS.length]); const p = s.P(s.u + s.W / 2 - 0.1, 2.42, 3.05); if (g % 2) lamp(p, 1.1); }
  // 길 건너: 문 닫은 행랑이 남쪽 끝을 막는다
  for (const [a, b, n] of [[-44, -16, 9], [-15.4, 14.6, 10], [15.2, 44, 9]]) shops({ x0: a, x1: b, z: 45.6, bays: Array(n).fill('shut'), flip: true });
  solid('EARTH_WALL', V(0, 2, 43.9), 90, 4, 0.2);
  for (const [x, z, ry, k, m] of [[-24, 37.6, 0.12, 'grain', 'RAMIE'], [-9.4, 40.2, 3.05, 'shoes', 'COTTON'], [11.6, 37.4, -0.08, 'fish', 'INDIGO'], [27.2, 40.0, 3.2, 'cloth', 'RAMIE'], [36.5, 37.0, 0.05, 'pots', 'COTTON']]) dress(stall(x, z, ry, 2.5, m), k);
  cartAt(-15.6, 37.2, 0.3); cartAt(19.6, 40.6, 2.8); cartAt(-35.0, 39.6, -0.25);
  sacksAt(-18.2, 39.8, 0.4, [3, 2, 1]); sacksAt(4.4, 35.4, 0.05, [3, 2]); sacksAt(21.4, 35.2, 1.2, [3, 2, 1]); sacksAt(32.0, 38.8, 0.9, [3, 2]); sacksAt(-29.4, 36.6, 0.1, [2, 1]); logs(-2.4, 35.0, 0, 2.2, 0.9);
  for (const [x0, x1] of [[-30, -14], [-6, 10], [16, 32]]) line(V(x0, 4.0, 33.4), V(x1, 4.0, 43.2), 0.9, 7);

  /* ================================================================ 피맛골 술집과 국밥집 */
  const hangMix = ['meju', 'greens', 'corn', 'greens'];
  const taverns = [
    house({ x: -36.4, z: 21.6, bays: [['room', 2.4], ['maru', 2.5], ['kitchen', 2.6], ['room', 2.4]], hang: hangMix }),
    house({ x: -18.4, z: 21.5, ry: 0.02, bays: [['room', 2.5], ['room', 2.4], ['maru', 2.4], ['kitchen', 2.8], ['room', 2.5]], mat: 'THATCH_OLD', hang: ['greens', 'corn'], gourds: 3 }),
    house({ x: 2.0, z: 21.6, bays: [['room', 2.6], ['maru', 2.6], ['kitchen', 2.8], ['maru', 2.6], ['room', 2.6]], tile: true, plaster: true, tall: 2.5 }),
    house({ x: 21.0, z: 21.4, ry: -0.02, bays: [['store', 2.4], ['kitchen', 2.7], ['room', 2.4], ['maru', 2.4], ['room', 2.4]], hang: hangMix }),
    house({ x: 37.4, z: 21.6, bays: [['room', 2.4], ['kitchen', 2.6], ['maru', 2.5], ['room', 2.4]], mat: 'THATCH_OLD', hang: ['meju', 'greens'], gourds: 2 }),
  ];
  taverns.forEach((t, i) => { for (const u of [-0.32, 0.3]) lamp(t.P(t.L * u, 2.02, t.hd + t.porch + 0.28), 1.0); if (i % 2 === 0) { const p = t.P(-t.L * 0.18, 0, t.hd + 0.4); table(p.x, 0.66, p.z); } }); // 주막 등
  for (const [x0, x1, z] of [[-43, -31.6, 25.9], [-25, -12, 26.0], [-4, 9, 26.0], [15, 27, 25.9], [32, 43, 25.9]]) line(V(x0, 2.95, z), V(x1, 2.95, z + 0.25), 0.28, 5);
  jars(-29.6, 24.8, 0.1, 5); logs(-10.6, 24.4, 0.05, 2.0, 1.1); sacksAt(10.9, 25.0, 1.4, [2, 1]); jars(29.8, 24.9, -0.1, 5); K.sacks(-31.0, 27.3, 0.05, [2]); rolls(-7.4, 27.35, PI, 3); rolls(13.4, 27.35, PI, 2);
  for (const [x, z] of [[-26.6, 26.9], [6.2, 24.95], [18.1, 27.1], [33.4, 24.9]]) { deckless(x, z); }
  function deckless(x, z) { jarAt(x, z, 1.0); jarAt(x + 0.62, z + 0.05, 0.72); }
  K.brazier(-14.2, 0, 25.4, 0.55); K.brazier(24.6, 0, 25.3, 0.55);

  /* ================================================================ 초가 마당 (남쪽 줄, z 1~15) */
  const O = 'THATCH_OLD', N = 'THATCH_NEW';
  // 서쪽 끝 집
  wall([[-28.9, 11.0], [-28.7, 1.2], [-43.4, 0.8]]); wall([[-43.4, 15.1], [-33.0, 14.8]]); wall([[-30.6, 14.9], [-28.9, 14.8], [-28.8, 13.2]]); brushGate(-31.8, 14.9, 0, 2.0);
  { const h = house({ x: -36.6, z: 4.3, bays: [['kitchen', 2.6], ['room', 2.4], ['maru', 2.4], ['room', 2.4]], mat: 'THATCH', hang: hangMix, gourds: 4 }); hats(h.P, h.hd + 0.07, [[-0.95, 1.95, 0.26], [3.75, 2.0, 0.28]]); }
  house({ x: -41.3, z: 11.4, ry: H, bays: [['store', 2.4], ['store', 2.2]], dep: 2.4, porch: 0, mat: O, chimney: 0, rise: 1.15 });
  jars(-31.4, 3.0, -H, 8); stack(-35.0, 12.7); logs(-39.0, 14.0, 0, 2.4, 1.0); jige(-30.0, 9.0, -H); laundry([-38.6, 9.2], [-32.6, 9.8], [[0.10, 0.34, 1.15, 'COTTON'], [0.42, 0.60, 0.95, 'INDIGO'], [0.68, 0.9, 1.2, 'RAMIE']]); peppers(-36.2, 9.9, 0.1);
  // ㄱ자 집
  wall([[-26.4, 14.7], [-26.2, 1.0], [-12.6, 0.9]], { mat: 'THATCH' }); wall([[-10.2, 1.0], [-9.4, 1.1], [-9.6, 9.8]]); wall([[-9.6, 12.2], [-9.7, 14.9], [-13.6, 14.8]]); wall([[-15.8, 14.9], [-26.4, 14.7]]); brushGate(-11.4, 1.0, PI, 1.9); brushGate(-14.7, 14.9, 0, 1.8);
  house({ x: -18.0, z: 4.3, bays: [['room', 2.4], ['room', 2.4], ['maru', 2.4], ['kitchen', 2.6]], mat: O, hang: ['greens', 'corn', 'meju'], gourds: 5 }); house({ x: -23.6, z: 10.2, ry: H, bays: [['store', 2.4], ['room', 2.5]], dep: 2.8, mat: O, chimney: 0 });
  tree(-12.6, 8.8, 7.2, 41, { fruit: 130 }); jars(-13.0, 3.6, -0.5, 7); deck(-17.0, 9.4, 0.15); sacksAt(-20.4, 13.4, 0.05, [3, 2]); ladder(-12.55, 5.95, PI); rolls(-25.75, 6.6, H, 3);
  // 우물터와 당산나무
  { const x = 5.6, z = 9.2, seg = 14; for (let j = 0; j < 4; j++) for (let i = 0; i < seg; i++) { const a = (i + (j % 2) * 0.5) / seg * 6.283, p = V(x + 0.98 * Math.cos(a), 0.12 + j * 0.21, z + 0.98 * Math.sin(a)); put(batch('wellstone', () => { const s = new THREE.BoxGeometry(0.40, 0.205, 0.26, 2, 2, 2), q = s.attributes.position, e = lcg(8); for (let k = 0; k < q.count; k++) q.setXYZ(k, q.getX(k) * (0.95 + 0.07 * e()), q.getY(k), q.getZ(k) * (0.95 + 0.12 * e())); s.computeVertexNormals(); return s; }, 'GRANITE'), at(p.x, p.y, p.z, -a + H), gray(0.65, 1.0)); } drum('GRANITE', x, 0, z, 1.1, 0.86, 14); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 1.5 + 0.055 * i; put(batch(`slab${i % 7}`, slab(900 + (i % 7) * 17), 'PAVING', { shadow: false }), at(x + d * Math.cos(a), 0, z + d * Math.sin(a), a, V(rnd(0.6, 0.9), 1.1, rnd(0.5, 0.75))), gray(0.7, 1.05)); } for (const s of [-1, 1]) { rod('TIMBER', V(x + s * 1.25, 0, z), V(x + s * 1.25, 2.5, z), 0.085, 9, 0.9); drum('WOOD_COLUMN', x + s * 1.25, 0, z, 0.08, 2.4, 8); } rod('TIMBER', V(x - 1.45, 2.42, z), V(x + 1.45, 2.42, z), 0.07, 8); rod('ROPE', V(x + 0.1, 2.4, z), V(x + 0.1, 1.05, z), 0.014, 5); thatch({ P: frame(x, z, 0), len: 2.7, dep: 1.5, eaveY: 2.55, rise: 0.75, over: 0.55, mat: O, courses: 4, M: 40 }); }
  tree(-1.8, 6.4, 11.5, 97, { r0: 0.052, spread: 0.72, depth: 6 }); // 당산나무: 금줄과 오색 천
  { const x = -1.8, z = 6.4, n = 26, ring = (i, y) => { const a = (i / n) * 6.283; return V(x + 0.72 * Math.cos(a), y + 0.05 * Math.sin(a * 3), z + 0.72 * Math.sin(a)); }; for (let i = 0; i < n; i++) { rod('ROPE', ring(i, 1.55), ring(i + 1, 1.55), 0.028, 6); if (i % 2 === 0) { const p = ring(i, 1.52); cloth(p, ring(i + 0.7, 1.52), 0, 1, rnd(0.3, 0.5), ['COTTON', 'SILK_RED', 'SILK_BLUE', 'SILK_GOLD', 'COTTON'][(i / 2) % 5], cl++); } } for (let i = 0; i < 22; i++) { const a = i * 0.2856, d = 1.55 + rnd(-0.12, 0.12); stone(x + d * Math.cos(a), z + d * Math.sin(a), rnd(0.16, 0.30)); } }
  deck(1.8, 12.6, 0.2, 2.2, 1.6); deck(9.2, 4.2, -0.3, 2.0, 1.5); sacksAt(-4.6, 12.0, 1.2, [3, 2]); logs(9.6, 13.2, 0.1, 2.0, 0.95); jars(8.9, 0.9, 0, 5); cartAt(-4.4, 1.4, 1.2);
  lineAt([[-5.4, 13.8, 3.2], [2.0, 14.6, 3.3], [10.8, 12.9, 3.2]], 6); lineAt([[-5.6, -0.4, 3.2], [2.6, 0.4, 3.3], [11.0, 1.6, 3.2]], 6);
  function lineAt(ps, n) { for (const [x, z, y] of ps) rod('TIMBER', V(x, 0, z), V(x, y + 0.1, z), 0.05, 8, 0.85); for (let i = 0; i < ps.length - 1; i++) line(V(ps[i][0], ps[i][2], ps[i][1]), V(ps[i + 1][0], ps[i + 1][2], ps[i + 1][1]), 0.45, n); }
  // 우물 동쪽 집: 등을 돌리고 앉았다
  wall([[14.0, 2.6], [14.2, 0.9], [16.0, 0.8]]); wall([[18.2, 0.8], [28.6, 1.1], [28.4, 14.8], [14.2, 15.0], [14.0, 5.0]], { mat: 'THATCH' }); brushGate(17.1, 0.8, PI, 1.8); brushGate(14.0, 3.8, -H, 1.9);
  house({ x: 21.4, z: 11.8, ry: PI, bays: [['room', 2.4], ['maru', 2.4], ['room', 2.4], ['kitchen', 2.6]], mat: 'THATCH', hang: hangMix, gourds: 4 }); stack(26.2, 3.6, 1.35, 2.7); cartAt(21.4, 4.4, 0.5); jars(16.0, 12.4, H, 6); peppers(17.6, 6.6, -0.2); jige(27.7, 7.6, -H);
  // 동쪽 끝 집: 서쪽을 본다
  wall([[31.2, 1.0], [43.4, 0.7]]); wall([[31.0, 4.4], [31.2, 14.8], [32.6, 14.9]]); wall([[34.9, 14.9], [43.4, 15.0]]); brushGate(31.1, 2.8, -H, 2.0); brushGate(33.8, 14.9, 0, 1.9);
  house({ x: 39.6, z: 7.8, ry: -H, bays: [['kitchen', 2.6], ['room', 2.4], ['maru', 2.4], ['room', 2.3]], mat: O, hang: ['corn', 'greens'], gourds: 3 }); jars(42.0, 2.2, 0.1, 6); logs(33.0, 6.4, H, 2.4, 1.15); laundry([33.2, 9.4], [35.4, 13.4], [[0.12, 0.42, 1.1, 'RAMIE'], [0.52, 0.86, 1.25, 'COTTON']]);

  /* ================================================================ 가운데 줄 (z -18~-2) */
  wall([[-43.4, -2.3], [-30.6, -2.1]]); wall([[-28.4, -2.1], [-26.2, -2.0], [-26.0, -8.8]]); wall([[-26.1, -11.0], [-26.3, -18.0], [-43.4, -18.2]], { mat: 'THATCH' }); brushGate(-29.5, -2.1, 0, 1.9); brushGate(-26.0, -9.9, H, 1.9);
  house({ x: -34.2, z: -14.0, bays: [['room', 2.4], ['kitchen', 2.6], ['room', 2.4], ['maru', 2.4]], mat: 'THATCH', hang: hangMix, gourds: 5 }); house({ x: -41.2, z: -6.6, ry: H, bays: [['store', 2.4], ['store', 2.4], ['room', 2.3]], dep: 2.6, mat: O, chimney: 0 });
  stack(-29.2, -6.0, 1.2, 2.4); jars(-28.4, -15.4, -H, 7); tree(-36.4, -6.0, 6.4, 57, { fruit: 90 }); sacksAt(-32.4, -9.2, 0.6, [2, 1]);
  wall([[-23.4, -7.6], [-23.5, -2.2], [-11.4, -2.0]]); wall([[-9.2, -2.0], [-6.8, -2.1], [-7.0, -10.8]]); wall([[-7.0, -13.0], [-7.2, -18.0], [-23.6, -17.8], [-23.5, -9.8]], { mat: 'THATCH' }); brushGate(-10.3, -2.0, 0, 1.9); brushGate(-7.0, -11.9, H, 1.9); brushGate(-23.4, -8.7, -H, 1.9);
  house({ x: -15.6, z: -5.6, ry: PI, bays: [['room', 2.4], ['maru', 2.4], ['kitchen', 2.6], ['room', 2.4]], mat: O, hang: ['meju', 'corn'], gourds: 3 }); house({ x: -20.6, z: -14.2, ry: H, bays: [['room', 2.4], ['store', 2.4]], dep: 2.7, mat: 'THATCH', chimney: 0 });
  deck(-12.6, -13.2, 0.3); jars(-9.0, -16.2, PI, 7); logs(-15.4, -17.0, 0, 2.6, 1.1); laundry([-17.0, -10.4], [-10.6, -10.0], [[0.08, 0.3, 1.2, 'COTTON'], [0.38, 0.52, 0.9, 'SILK_RED'], [0.6, 0.86, 1.15, 'INDIGO']]);
  // 타작마당이 있는 큰 집
  wall([[-4.6, -7.6], [-4.5, -2.0], [-0.4, -2.1]]); wall([[2.4, -2.1], [14.0, -2.0], [14.1, -10.4]], { mat: 'THATCH' }); wall([[14.1, -12.8], [14.2, -18.1], [-4.4, -18.0], [-4.6, -10.0]]); brushGate(1.0, -2.1, 0, 2.3); brushGate(-4.6, -8.8, -H, 2.0); brushGate(14.1, -11.6, H, 2.0);
  house({ x: 3.6, z: -14.6, bays: [['kitchen', 2.7], ['room', 2.4], ['room', 2.4], ['maru', 2.6], ['room', 2.4]], mat: N, hang: hangMix, gourds: 5 }); house({ x: 11.6, z: -6.2, ry: -H, bays: [['store', 2.4], ['store', 2.4]], dep: 2.6, porch: 0, mat: O, chimney: 0, rise: 1.2 });
  stack(-1.8, -4.8, 1.3, 2.7); stack(1.9, -9.6, 1.1, 2.2); peppers(6.4, -6.2, 0.25, 2.6, 1.7); sacksAt(8.4, -9.8, 0.2, [3, 2, 1]); jars(-2.9, -13.4, H, 6); jige(9.8, -8.9, PI);
  // 앞뒤로 마당을 둔 집
  wall([[16.8, -4.9], [16.7, -2.2], [18.2, -2.1]]); wall([[20.4, -2.1], [30.9, -2.2], [31.1, -18.0], [30.4, -18.1]], { mat: 'THATCH' }); wall([[28.0, -18.1], [16.6, -18.0], [16.8, -7.1]]); brushGate(16.8, -6.0, -H, 1.9); brushGate(19.3, -2.1, 0, 1.8); brushGate(29.2, -18.1, PI, 1.9);
  house({ x: 24.2, z: -10.2, ry: -H, bays: [['room', 2.4], ['kitchen', 2.6], ['maru', 2.4], ['room', 2.4]], mat: O, hang: ['greens', 'meju'], gourds: 4 }); jars(29.4, -5.0, -H, 7); logs(19.4, -16.6, 0, 2.4, 1.0); deck(19.6, -9.6, H, 1.9, 1.4); tree(28.6, -13.4, 6.8, 73, { fruit: 110 }); stack(27.9, -16.1, 1.0, 2.1);
  wall([[33.6, -13.6], [33.5, -5.4]]); wall([[33.6, -3.2], [33.6, -2.2], [43.4, -2.0]]); wall([[33.6, -15.8], [33.6, -18.0], [43.4, -18.1]]); brushGate(33.6, -4.3, -H, 1.9); brushGate(33.6, -14.7, -H, 1.9);
  house({ x: 40.0, z: -9.8, ry: -H, bays: [['room', 2.4], ['maru', 2.4], ['kitchen', 2.6], ['room', 2.3]], mat: 'THATCH', hang: hangMix, gourds: 3 }); sacksAt(35.2, -8.6, 1.5, [3, 2]); jars(35.0, -16.6, 0, 5); rolls(36.2, -2.75, PI, 3);

  /* ================================================================ 북쪽 줄 (z -36~-21) */
  wall([[-34.2, -21.2], [-43.4, -21.0]]); wall([[-32.0, -21.2], [-30.0, -21.3], [-29.8, -22.8]]); wall([[-29.9, -25.0], [-30.1, -36.2], [-39.8, -36.4]], { mat: 'THATCH' }); wall([[-42.0, -36.4], [-43.4, -36.4]]); brushGate(-33.1, -21.2, 0, 1.9); brushGate(-29.8, -23.9, H, 1.9); brushGate(-40.9, -36.4, PI, 1.9);
  house({ x: -36.6, z: -31.6, bays: [['maru', 2.4], ['room', 2.4], ['kitchen', 2.6], ['room', 2.4]], mat: O, hang: ['corn', 'greens'], gourds: 4 }); stack(-41.4, -24.4, 1.2, 2.5); jars(-31.4, -34.0, -H, 6); logs(-38.6, -22.2, 0, 2.4, 1.05);
  wall([[-15.2, -21.2], [-27.6, -21.0], [-27.4, -36.2], [-11.2, -36.3], [-11.0, -31.4]], { mat: 'THATCH' }); wall([[-13.0, -21.2], [-11.0, -21.1], [-10.9, -29.2]]); brushGate(-14.1, -21.2, 0, 1.9); brushGate(-10.9, -30.3, H, 1.9);
  house({ x: -18.8, z: -32.4, bays: [['room', 2.4], ['room', 2.4], ['kitchen', 2.6], ['maru', 2.4]], mat: 'THATCH', hang: hangMix, gourds: 4 }); house({ x: -24.6, z: -26.2, ry: H, bays: [['room', 2.4], ['store', 2.4]], dep: 2.7, mat: O, chimney: 0 });
  deck(-15.6, -26.0, 0.1); cartAt(-19.4, -25.6, 1.0); tree(-13.2, -33.8, 6.6, 29, { fruit: 70 }); jars(-12.4, -24.2, -H, 6);
  // 기와집: 회벽과 기와 담
  const TW = { kind: 'plaster', cap: 'tile', h: 1.75, foot: 0.75 }; wall([[-0.6, -21.4], [-8.4, -21.3], [-8.5, -36.2], [-6.4, -36.3]], TW); wall([[-4.0, -36.3], [10.2, -36.2], [10.1, -34.2]], TW); wall([[10.1, -31.8], [10.0, -21.2], [2.2, -21.4]], TW);
  { const P = frame(0.8, -21.4, 0), up = 3.0; for (const s of [-1, 1]) { both('GRANITE', 'GRANITE_BLOCK', P(s * 1.55, 0.2, 0), 0.5, 0.4, 0.5); both('WOOD_COLUMN', 'TIMBER', P(s * 1.55, 1.7, 0), 0.24, 2.7, 0.24); const a = s * 1.35; both('WOOD_PLANK', 'WOOD_PLANK', P(a, 1.4, -0.72), 0.05, 2.4, 1.3); for (const y of [0.6, 1.4, 2.2]) block('IRON', P(a - s * 0.03, y, -0.72), 0.015, 0.09, 1.2); } plank('TIMBER', P(-1.8, up - 0.05, 0), P(1.8, up - 0.05, 0), 0.26, 0.2, V(0, 1, 0)); A.box('gate_t', 'WOOD_PLANK', 3.2, 0.5, 0.05, 0.8, up + 0.28, -21.4); C.gable('gate_r', 0.8, -21.4, 0, 3.3, 1.3, up + 0.55, up + 1.25, 0, 0.65); for (const s of [-1, 1]) lamp(P(s * 1.75, 2.35, 0.45), 1.25); }
  house({ x: 1.0, z: -31.2, bays: [['room', 2.7], ['maru', 2.9], ['maru', 2.9], ['room', 2.7], ['kitchen', 2.8]], dep: 3.4, porch: 1.0, base: 0.55, tall: 2.6, tile: true, plaster: true }); house({ x: -5.8, z: -26.0, ry: H, bays: [['store', 2.5], ['room', 2.5]], dep: 2.8, porch: 0, tile: true, plaster: true, chimney: 0 });
  K.pine(7.4, -25.2, 6.2, 0.42, 19); drum('WOOD_COLUMN', 7.4, 0, -25.2, 0.17, 2.4, 8); jars(8.0, -34.6, PI, 6); K.brazier(-1.6, 0, -26.8, 0.95); K.brazier(3.6, 0, -26.8, 0.95); for (let z = -22.6, k = 0; z > -27.6; z -= rnd(0.72, 0.92), k++) put(batch(`slab${k % 7}`, slab(900 + (k % 7) * 17), 'PAVING', { shadow: false }), at(0.9 + rnd(-0.12, 0.12), 0, z, rnd(0, 6), V(rnd(0.8, 1.1), 1.2, rnd(0.55, 0.72))), gray(0.75, 1.05));
  wall([[12.6, -32.0], [12.5, -21.2], [27.2, -21.0], [27.0, -36.2], [26.2, -36.2]], { mat: 'THATCH' }); wall([[24.0, -36.2], [12.7, -36.3], [12.6, -34.2]]); brushGate(12.6, -33.1, -H, 1.9); brushGate(25.1, -36.2, PI, 1.9);
  house({ x: 19.8, z: -25.0, ry: PI, bays: [['room', 2.4], ['kitchen', 2.6], ['room', 2.4], ['maru', 2.4]], mat: 'THATCH', hang: ['meju', 'greens', 'corn'], gourds: 5 }); stack(15.2, -30.2, 1.2, 2.5); laundry([18.4, -31.8], [24.6, -31.2], [[0.1, 0.32, 1.2, 'RAMIE'], [0.42, 0.66, 1.05, 'COTTON'], [0.74, 0.9, 0.8, 'INDIGO']]); jars(25.6, -29.0, -H, 7); logs(20.6, -35.2, 0, 2.6, 1.1);
  wall([[29.6, -22.8], [29.6, -21.2], [43.4, -21.0]]); wall([[29.5, -25.0], [29.4, -36.2], [31.2, -36.3]]); wall([[33.4, -36.3], [43.4, -36.2]]); brushGate(29.6, -23.9, -H, 1.9); brushGate(32.3, -36.3, PI, 1.9);
  house({ x: 38.8, z: -28.8, ry: -H, bays: [['room', 2.4], ['kitchen', 2.6], ['room', 2.4], ['maru', 2.4]], mat: O, hang: hangMix, gourds: 4 }); deck(33.0, -30.6, 0.4); sacksAt(32.0, -26.6, 0.9, [3, 2]); jars(42.0, -35.0, 0, 5); peppers(33.2, -34.0, 0.1);

  /* ================================================================ 뒷길과 바깥 */
  const EDGE = { kind: 'stone', h: 1.85, t: 0.6 }; wall([[44.0, 43.4], [43.9, -43.8], [-43.9, -43.9], [-44.0, 43.4]], EDGE);
  cartAt(-24.0, -40.0, 0.2); sacksAt(-10.2, -38.6, 0.1, [3, 2, 1]); logs(13.8, -41.8, 0.05, 2.6, 1.15); stack(30.0, -41.0, 1.25, 2.6); jars(-36.0, -42.6, 0, 6); sacksAt(4.6, -42.4, 0.2, [3, 2]);
  const far = lcg(5), fr = (a, b) => a + (b - a) * far(); for (let i = 0; i < 30; i++) { const s = i % 3, u = -46 + (Math.floor(i / 3) / 9) * 92 + fr(-2, 2), d = fr(50.5, 54) + (i % 2) * 9; const [x, z] = s === 0 ? [u, -d] : s === 1 ? [-d, u * 0.9 - 4] : [d, u * 0.9 - 4]; hut(x, z, s === 0 ? fr(-0.2, 0.2) : H + fr(-0.2, 0.2), fr(6.5, 9.5), fr(3.2, 4.0), i % 4 ? 'THATCH_OLD' : 'THATCH'); }
  [[-52, -47, 11, 0.3, 131], [-30, -48.5, 12, 0.25, 137], [9, -48, 10, 0.3, 139], [36, -48.5, 13, 0.25, 149], [49, -20, 12, 0.25, 151], [48.6, 9, 10, 0.3, 157], [-48.8, -14, 12, 0.3, 163], [-49, 17, 11, 0.25, 167]].forEach((a) => K.pine(...a)); for (const [x, z, h, s] of [[-47.5, 5, 8.5, 211], [47.8, -34, 9, 223], [20, -47.6, 8, 227], [-14, -47.4, 9, 229]]) tree(x, z, h, s);

  /* ================================================================ 골목을 끊는 헛간과 담 토막: 양쪽에서 번갈아 나와 길게 보이지 않는다 */
  /** 헛간: 널벽 세 면에 이엉. 총탄은 뚫고 지나간다 */
  const shed = (x, z, ry, w = 2.3, d = 1.5, mat = O) => { const P = frame(x, z, ry), h = 1.95; for (const [u, v, l, a] of [[0, -d / 2, w, 0], [-w / 2, 0, d, H], [w / 2, 0, d, H]]) { solid('WOOD_PLANK', P(u, h / 2, v), l, h, 0.045, ry + a); const n = Math.round(l / 0.2), c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const k = -l / 2 + (i + 0.5) * l / n, p = P(u + k * c, 0, v + k * s); plank('WOOD_PLANK', p.clone().setY(rnd(0.02, 0.07)), p.clone().setY(h), l / n - 0.012, 0.03, P(c, 0, s).sub(P(0, 0, 0))); } } for (const u of [-1, 1]) for (const v of [-1, 1]) rod('TIMBER', P(u * w / 2, 0, v * d / 2), P(u * w / 2, h + 0.05, v * d / 2), 0.06, 8, 0.9); for (const y of [0.5, 1.5]) for (const v of [-d / 2 - 0.03]) plank('TIMBER', P(-w / 2, y, v), P(w / 2, y, v), 0.09, 0.04, V(0, 1, 0)); thatch({ P, len: w, dep: d, eaveY: h - 0.02, rise: 0.72, over: 0.38, mat, courses: 4, M: 40, thick: 0.2 }); K.sacks(...(({ x: a, z: b }) => [a, b])(P(0, 0, -0.2)), ry, [2]); };
  for (const [x, z, ry, m] of [[-36.0, 16.2, PI], [-20.6, 16.1, PI, 'THATCH'], [-16.4, 18.55, 0], [6.6, 18.2, 0], [23.6, 16.2, PI], [19.6, 18.4, 0, 'THATCH'], [39.4, 16.3, PI], [35.6, 18.6, 0]]) shed(x, z, ry, 2.5, 1.75, m ?? O);
  for (const [x, z, ry] of [[-37.4, -1.42, PI], [-31.9, 0.12, 0], [-19.4, -1.32, PI], [-14.6, 0.18, 0], [20.6, 0.2, 0], [25.6, -1.42, PI], [39.4, 0.05, 0], [35.2, -1.38, PI], [-39.4, -18.85, 0], [-34.6, -20.42, PI], [-21.2, -18.45, 0], [-16.6, -20.42, PI], [5.4, -18.7, 0], [9.9, -20.55, PI], [19.8, -20.4, PI], [24.6, -18.75, 0], [35.6, -18.75, 0], [40.4, -20.3, PI]]) shed(x, z, z > -10 ? (ry ? 0 : PI) : (ry ? PI : 0) + PI, 2.2, 1.0);
  shed(-17.6, -41.4, 0, 3.2, 2.2, 'THATCH'); shed(17.4, -38.4, PI, 3.2, 2.2); shed(-30.4, -38.6, PI, 2.8, 1.9);
  for (const [x, s] of [[-29.4, 1], [-9.6, 1], [11.2, 1], [30.6, 1]]) { wall([[x, 23.6], [x + 0.1, 26.35]], { kind: 'stone', mat: O }); wall([[x + 3.6 * s, 26.25], [x + 3.55 * s, 28.0]], { mat: O }); }

  /* ================================================================ 골목 바닥: 디딤돌, 잔돌, 지푸라기, 풀 */
  for (const [x0, z0, x1, z1] of [[-42, 26.4, 42, 26.4], [-42, 16.4, 42, 16.4], [-42, -0.6, -28, -0.6], [-24, -0.6, -8, -0.6], [15, -0.6, 42, -0.6], [-42, -19.6, 42, -19.6], [-27.6, 24, -27.6, 1], [12.4, 24, 12.4, -1], [29.8, 24, 29.8, -1], [-8.3, 24, -8.3, 14]]) { const L = Math.hypot(x1 - x0, z1 - z0); for (let t = 0; t < L; t += rnd(0.8, 2.1)) { if (R() < 0.25) continue; const x = x0 + (x1 - x0) * t / L, z = z0 + (z1 - z0) * t / L, o = rnd(-0.35, 0.35); put(batch(`slab${Math.floor(R() * 7)}`, slab(900 + Math.floor(R() * 7) * 17), 'PAVING', { shadow: false }), at(x + (x0 === x1 ? o : 0), 0, z + (x0 === x1 ? 0 : o), rnd(0, 6), V(rnd(0.5, 0.9), rnd(0.8, 1.2), rnd(0.45, 0.7))), gray(0.7, 1.05)); } }
  for (let i = 0; i < 1500; i++) { const x = rnd(-43, 43), z = rnd(-43, 43), a = rnd(0, 6.28), L = rnd(0.05, 0.15); rod('STRAW', V(x - Math.cos(a) * L, 0.010 + rnd(0, 0.01), z - Math.sin(a) * L), V(x + Math.cos(a) * L, 0.010 + rnd(0, 0.015), z + Math.sin(a) * L), 0.0045, 3); }
  // 낙엽: 나무 밑과 담 밑에 많다
  { const leafGeo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.55, 0.12, 0, 0, 0.03, 1, 0, 0, -1, 0, 0.03, 1, -0.55, 0.16, 0.1], 3)); g.computeVertexNormals(); return g; }, drop = (x, z) => put(batch('leaf', leafGeo, 'LEAF', { shadow: false }), at(x, 0.012 + rnd(0, 0.012), z, rnd(0, 6.28), rnd(0.022, 0.046), rnd(-0.25, 0.25), rnd(-0.25, 0.25)), new THREE.Color().setHSL(rnd(0.05, 0.11), rnd(0.25, 0.7), rnd(0.35, 0.75)));
    for (const [x, z, r, n] of [[-1.8, 6.4, 6.5, 900], [-12.6, 8.8, 4, 330], [-36.4, -6, 4, 300], [28.6, -13.4, 3.6, 300], [-13.2, -33.8, 3.6, 260]]) for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = r * Math.sqrt(R()) * rnd(0.7, 1.25); drop(x + d * Math.cos(a), z + d * Math.sin(a)); }
    for (const m of C.solids.children) if (m.name.startsWith('wall_') && m.userData.surface === 'GRANITE') { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) if (p.getY(i) < 0.05 && R() < 0.8) drop(p.getX(i) + rnd(-0.45, 0.45), p.getZ(i) + rnd(-0.45, 0.45)); }
    for (let i = 0; i < 1100; i++) drop(rnd(-43, 43), rnd(-43, 43)); }
  for (let i = 0; i < 260; i++) { const s = rnd(0.02, 0.07); put(batch(`rock${i % 3}`, rock(5 + (i % 3)), 'GRANITE'), at(rnd(-43, 43), s * 0.15, rnd(-43, 43), rnd(0, 6), s), gray(0.6, 1.0)); }
  const tufts = K.tufts = []; for (const m of C.solids.children) { if (!m.name.startsWith('wall_') || m.userData.surface !== 'GRANITE') continue; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) if (p.getY(i) < 0.05 && R() < 0.42) tufts.push([p.getX(i) + rnd(-0.12, 0.12), p.getZ(i) + rnd(-0.12, 0.12)]); }

  const tris = C.finish() + K.finish(22), instanced = A.finalizeInstancing();
  return { group: A.group, aoGroup: C.ao, crates: [], lanternLights: [], resetDynamic() {}, instanced, rooms: C.rooms, props: { group: K.group, lanterns: K.lanterns, fires: K.fires, clumps: K.clumps, tufts, tris } };
}

/** 무료 3D 모델 자리 (../models.js 의 PLACES 와 같은 줄 꼴) */
export const PLACES = [
  ['tub', '*', 7.2, 0, 10.6, 0.4, 1.3], ['bucket', '*', 4.4, 0, 10.7, 2.2, 1.25], ['bucket', '*', 5.5, 0.86, 8.35, 0.2, 1.0], ['basket', '*', -30.0, 0, 5.4, 0.8, 1.9], ['basket', '*', -15.0, 0, 7.6, 2.6, 2.0], ['tub', '*', -33.4, 0, 7.6, 0.3, 1.25],
  ['basin', 0, -14.2, 0.46, 9.0, 0, 1.2], ['basket', '*', 18.8, 0, 8.6, 1.2, 2.0], ['crock', 0, 34.0, 0, 11.4, 0.2, 1.1], ['basket', '*', 34.6, 0, 5.0, 2.0, 1.9], ['bucket', '*', -38.4, 0, -9.8, 0.4, 1.2], ['basket', '*', -31.6, 0, -11.2, 1.4, 2.0],
  ['stump', 0, -31.0, -0.05, -4.2, 0.6, 0.6], ['axe', 0, -30.95, 0.54, -4.25, 0.9, 1.0, 0, 2.75], ['branches', 0, -30.2, 0.05, -3.9, 0.4, 1.0], ['stump', 0, 17.8, -0.05, -14.8, 1.6, 0.6], ['axe', 0, 17.85, 0.54, -14.85, 2.0, 1.0, 0, 2.75], ['branches', 1, 18.6, 0.06, -14.4, 1.3, 1.1],
  ['basket', '*', -10.6, 0, -8.4, 0.5, 1.9], ['tub', '*', 5.2, 0, -10.8, 1.1, 1.3], ['basket', '*', 7.6, 0, -8.2, 2.1, 2.0], ['bucket', '*', 20.4, 0, -6.4, 0.4, 1.2], ['basket', '*', 36.4, 0, -11.8, 1.8, 2.0], ['tub', '*', -33.0, 0, -27.0, 0.6, 1.3],
  ['basket', '*', -17.4, 0, -28.6, 0.9, 1.9], ['bucket', '*', 21.6, 0, -28.6, 1.4, 1.2], ['tub', '*', 35.0, 0, -28.4, 0.2, 1.3], ['basket', '*', -8.8, 0, 35.2, 0.4, 2.0], ['basket', '*', 14.6, 0, 35.6, 1.3, 2.1], ['tub', '*', 30.0, 0, 35.1, 0.3, 1.2],
  ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.72, d = 1.75 + (i % 3) * 0.22; return i % 3 ? ['mossrock', i % 6, -1.8 + d * Math.cos(a), -0.08, 6.4 + d * Math.sin(a), a * 3, 0.24 + 0.05 * (i % 3)] : ['fern', i % 3, -1.8 + d * Math.cos(a), 0, 6.4 + d * Math.sin(a), a, 0.7]; }),
  ...Array.from({ length: 70 }, (_, i) => { const u = -42 + ((i * 37) % 84) + (i % 5) * 0.17, side = i % 3, off = 43.35 + (i % 4) * 0.05, m = i % 7 === 0 ? 'shrub' : 'weed', p = side === 0 ? [u, -off] : side === 1 ? [-off, u * 0.92 - 3] : [off, u * 0.92 - 3]; return [m, i % (m === 'weed' ? 4 : 1), p[0], 0, p[1], i * 2.3, m === 'weed' ? 1.3 : 0.8]; }),
];
