/**
 * src/look/parts.js: 소품 부품 (look/trial1). 볏섬, 장독, 달구지, 등불, 화로, 소나무처럼 여러 지도가 함께 쓰는 것만 둔다.
 *
 * 부품은 인스턴스 묶음에 쌓이고 finish() 가 한 번에 그림으로 바꾼다. 충돌체는 만들지 않는다: 총알을 막아야 하는 지도(maps/)가 따로 둔다.
 * DOM 을 쓰지 않는다: gi/_bake.mjs 가 node 에서 같은 소품을 지어 빛을 굽는다.
 */
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 고정 시드 난수: 전역 스트림(core/rng.js)을 건드리지 않는다 */
export function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/** twig: 싸리 울타리와 화목에 쓰는 재질 */
export function createParts(mats, seed = 20261225, twig = 'BARK') {
  const group = new THREE.Group(); group.name = 'look_props';
  const R = lcg(seed), rnd = (a, b) => a + (b - a) * R();
  const batches = new Map(); // key → { geo, mat, xf[], opts }
  const UP = V(0, 1, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
  const batch = (key, geo, mat, opts = {}) => { if (!batches.has(key)) batches.set(key, { geo: geo(), mat, xf: [], tint: [], opts }); return batches.get(key); };
  const put = (b, m, tint = null) => { b.xf.push(m.clone()); b.tint.push(tint); };
  const at = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => _m.compose(V(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : s);
  /** 두 점을 잇는 둥근 막대. 결은 길이 방향 */
  const rod = (mat, a, b, r, seg = 8, taper = 1) => {
    const d = b.clone().sub(a), L = d.length();
    put(batch(`rod${seg}_${taper}_${mat}`, () => new THREE.CylinderGeometry(taper, 1, 1, seg, 1), mat), _m.compose(a.clone().add(b).multiplyScalar(0.5), _q.setFromUnitVectors(UP, d.divideScalar(L)), V(r, L, r)));
  };
  /** 두 점을 잇는 널. w 폭, t 두께, side 폭 방향 */
  const plank = (mat, a, b, w, t, side) => {
    const y = b.clone().sub(a), L = y.length(); y.divideScalar(L); const z = side.clone().cross(y).normalize(), x = y.clone().cross(z);
    const m = new THREE.Matrix4().makeBasis(x, y, z); m.scale(V(w, L, t)); m.setPosition(a.clone().add(b).multiplyScalar(0.5));
    put(batch(`plank_${mat}`, () => new THREE.BoxGeometry(1, 1, 1), mat), m);
  };
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  /** 귀퉁이가 뭉툭한 막돌 판 */
  const slab = (seed) => () => {
    const q = lcg(seed), n = 9, top = [], mid = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 0.5 / Math.max(Math.abs(c), Math.abs(s)) * (0.90 + 0.12 * q()); mid.push(V(c * k, 0.78 + 0.1 * q(), s * k)); top.push(V(c * k * 0.90, 1.0 - 0.12 * q(), s * k * 0.90)); }
    for (const p of [...top, ...mid]) p.y *= 0.034; // 두께는 미터로: 인스턴스 세로 배율은 1 근처
    const pos = [], tri = (a, b, c) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray()), cen = V(0, 0.034, 0);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, b0 = V(mid[i].x, -0.03, mid[i].z), b1 = V(mid[j].x, -0.03, mid[j].z); tri(cen, top[j], top[i]); tri(top[i], top[j], mid[j]); tri(top[i], mid[j], mid[i]); tri(mid[i], mid[j], b1); tri(mid[i], b1, b0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  const sack = () => lathe([[0.0, -0.40], [0.10, -0.395], [0.165, -0.36], [0.200, -0.30], [0.214, -0.225], [0.196, -0.205], [0.214, -0.185], [0.222, -0.02], [0.204, 0.0], [0.222, 0.02], [0.214, 0.185], [0.196, 0.205], [0.214, 0.225], [0.200, 0.30], [0.165, 0.36], [0.10, 0.395], [0.0, 0.40]], 18);
  const sacks = (x, z, ry, rows) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 0.86 + rnd(-0.03, 0.03), w = rnd(-0.04, 0.04); put(batch('sack', sack, 'STRAW'), _m.compose(V(x + u * c + w * s, 0.205 + j * 0.355, z - u * s + w * c), _q.setFromEuler(new THREE.Euler(rnd(0, 6), ry + rnd(-0.05, 0.05), Math.PI / 2, 'YZX')), V(1, 1, 1)), new THREE.Color().setScalar(rnd(0.82, 1.1))); } });
  };
  /** 달구지. 앞으로 기울어 멈췄다 */
  const cart = (X, Z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, w) => V(X + u * c + w * s, y, Z - u * s + w * c), tip = (u, y) => y + u * 0.085; // 앞으로 기울어 멈췄다
    for (const w of [-0.72, 0.72]) {
      const N = 14; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2; plank('TIMBER', P(0.60 * Math.cos(a), 0.62 + 0.60 * Math.sin(a), w), P(0.60 * Math.cos(b), 0.62 + 0.60 * Math.sin(b), w), 0.075, 0.075, P(0, 0, 1).sub(P(0, 0, 0))); if (i % 2 === 0) rod('TIMBER', P(0, 0.62, w), P(0.58 * Math.cos(a), 0.62 + 0.58 * Math.sin(a), w), 0.024, 6); }
      rod('TIMBER', P(0, 0.62, w - 0.10), P(0, 0.62, w + 0.10), 0.095, 10);
    }
    rod('TIMBER', P(0, 0.62, -0.8), P(0, 0.62, 0.8), 0.045, 8);
    for (const w of [-0.46, 0.46]) rod('TIMBER', P(-1.15, tip(-1.15, 0.76), w), P(2.35, tip(2.35, 0.60) - 0.34, w * 0.9), 0.045, 8);
    for (let i = 0; i < 9; i++) { const u = -1.1 + i * 0.262; plank('WOOD_PLANK', P(u, tip(u, 0.83), -0.60), P(u, tip(u, 0.83), 0.60), 0.24, 0.032, P(1, 0.085, 0).sub(P(0, 0, 0))); }
    for (const w of [-0.60, 0.60]) for (const y of [0.98, 1.16]) plank('WOOD_PLANK', P(-1.2, tip(-1.2, y), w), P(1.12, tip(1.12, y), w), 0.13, 0.026, UP);
    for (const w of [-0.60, 0.60]) for (const u of [-1.1, 0, 1.05]) rod('TIMBER', P(u, tip(u, 0.80), w * 1.05), P(u, tip(u, 1.30), w * 1.05), 0.024, 6);
    for (const [u, w, y] of [[-0.62, -0.22, 1.05], [-0.62, 0.24, 1.05], [0.18, 0.02, 1.05], [-0.4, 0.02, 1.38]]) put(batch('sack', sack, 'STRAW'), _m.compose(P(u, tip(u, y), w), _q.setFromEuler(new THREE.Euler(rnd(0, 6), ry + rnd(-0.1, 0.1), Math.PI / 2, 'YZX')), V(0.92, 0.92, 0.92)), new THREE.Color().setScalar(rnd(0.85, 1.05)));
  };
  const jar = () => lathe([[0.0, 0.0], [0.17, 0.0], [0.24, 0.10], [0.305, 0.30], [0.315, 0.44], [0.28, 0.60], [0.215, 0.70], [0.225, 0.735], [0.25, 0.745], [0.25, 0.775], [0.12, 0.815], [0.055, 0.82], [0.05, 0.86], [0.0, 0.865]], 28);
  const jar2 = () => lathe([[0.0, 0.0], [0.17, 0.0], [0.24, 0.10], [0.305, 0.30], [0.315, 0.44], [0.28, 0.60], [0.215, 0.70], [0.225, 0.735], [0.25, 0.745], [0.25, 0.775], [0.12, 0.815], [0.055, 0.82], [0.05, 0.86], [0.0, 0.865]], 32);
  const lanterns = [];
  const body = () => { const g = lathe([[0.112, -0.115], [0.142, -0.05], [0.148, 0.0], [0.146, 0.03], [0.136, 0.075], [0.120, 0.105]], 20); return g; };
  const hem = (y0, y1, r0, r1) => () => lathe([[r0, y0], [r1, y1]], 20);
  const lamp = (p, s = 1) => {
    lanterns.push(p.clone()); const m = at(p.x, p.y, p.z, rnd(0, 6), s);
    put(batch('lamp_body', body, 'LAMP_RED', { shadow: false }), m); put(batch('lamp_top', hem(0.105, 0.165, 0.121, 0.104), 'LAMP_BLUE', { shadow: false }), m); put(batch('lamp_low', hem(-0.175, -0.115, 0.098, 0.113), 'LAMP_BLUE', { shadow: false }), m);
    put(batch('lamp_cap', () => lathe([[0, 0.200], [0.030, 0.196], [0.108, 0.176], [0.108, 0.163], [0, 0.163]], 18), 'WOOD_LATTICE', { shadow: false }), m); put(batch('lamp_foot', () => lathe([[0, -0.190], [0.100, -0.188], [0.100, -0.174], [0, -0.174]], 18), 'WOOD_LATTICE', { shadow: false }), m);
    rod('SILK_GOLD', p.clone().add(V(0, -0.19 * s, 0)), p.clone().add(V(0, -0.34 * s, 0)), 0.012 * s, 5);
  };
  const line = (a, b, sag, n) => {
    const N = 14, f = (t) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < N; i++) rod('TIMBER', f(i / N), f((i + 1) / N), 0.011, 4);
    for (let i = 0; i < n; i++) { const p = f((i + 0.5) / n); rod('TIMBER', p, p.clone().add(V(0, -0.10, 0)), 0.006, 4); lamp(p.add(V(0, -0.29, 0)), 1.12); }
  };
  const box = (mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, tint = null) => put(batch(`box_${mat}`, () => new THREE.BoxGeometry(1, 1, 1), mat), _m.compose(V(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(w, h, d)), tint);
  const gray = (a, b) => new THREE.Color().setScalar(rnd(a, b));
  /** 싸리 울타리 한 줄 */
  const brush = (a, b, h) => { const n = Math.round(a.distanceTo(b) / 0.055); for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, k / n).add(V(rnd(-0.03, 0.03), 0, rnd(-0.03, 0.03))); rod(R() < 0.5 ? twig : 'TIMBER', p, p.clone().add(V(rnd(-0.05, 0.05), h * rnd(0.86, 1.1), rnd(-0.05, 0.05))), rnd(0.011, 0.019), 5, 0.5); } for (const y of [0.35, 0.95, 1.5]) for (const o of [-0.035, 0.035]) rod('TIMBER', a.clone().add(V(0, y, o)), b.clone().add(V(0, y, o)), 0.018, 5); };
  /** 줄에 걸린 천 */
  const cloth = (a, b, u0, u1, drop, mat, seed) => { const nx = 8, ny = 10, pos = [], idx = []; const f = (u, v) => { const t = u0 + (u1 - u0) * u; return a.clone().lerp(b, t).add(V(0.05 * Math.sin(u * 9 + seed) * v, -0.30 * 4 * t * (1 - t) - v * drop, 0.10 * v * Math.sin(u * 7 + seed * 2) + 0.05 * v)); }; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(...f(i / nx, j / ny).toArray()); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mats[mat]); m.name = `look_cloth_${seed}`; m.castShadow = m.receiveShadow = true; group.add(m); };
  const fires = [];
  const brazier = (x, y0, z, leg) => {
    if (leg) for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; rod('IRON', V(x + 0.34 * Math.cos(a), y0, z + 0.34 * Math.sin(a)), V(x + 0.13 * Math.cos(a), y0 + leg + 0.05, z + 0.13 * Math.sin(a)), 0.020, 6); }
    const y = y0 + leg; put(batch('bowl', () => lathe([[0, 0], [0.12, 0.0], [0.27, 0.10], [0.335, 0.22], [0.355, 0.225], [0.345, 0.245], [0.300, 0.235], [0.24, 0.12], [0, 0.09]], 16), 'IRON'), at(x, y, z));
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; rod('CHAR', V(x + 0.22 * Math.cos(a), y + 0.16, z + 0.22 * Math.sin(a)), V(x - 0.05 * Math.cos(a + 0.5), y + 0.50, z - 0.05 * Math.sin(a + 0.5)), 0.036, 6); }
    fires.push(V(x, y + 0.26, z));
  };
  const clumps = [];
  const pine = (x, z, h, lean, seed) => {
    const q = lcg(seed), r = (a, b) => a + (b - a) * q(), dir = r(0, 6.28); let p = V(x, -0.1, z), v = V(Math.cos(dir) * lean, 1, Math.sin(dir) * lean).normalize(); const N = 9, step = h / N; let rad = h * 0.026;
    for (let i = 0; i < N; i++) {
      const w = V(r(-0.38, 0.38), 0, r(-0.38, 0.38)), n = p.clone().addScaledVector(v, step); rod('BARK', p, n, rad, 8, 0.90); v.add(w).setY(Math.max(v.y, 0.55)).normalize(); p = n; rad *= 0.88;
      if (i >= 4) for (let b = 0, m = i === N - 1 ? 3 : 2; b < m; b++) {
        const a = r(0, 6.28), L = h * r(0.13, 0.26) * (1.25 - i * 0.07), e = p.clone().add(V(Math.cos(a) * L, L * r(0.05, 0.30), Math.sin(a) * L)); rod('BARK', p, e, rad * 0.55, 5, 0.45);
        for (let c = 0; c < 3; c++) { const t = 0.55 + c * 0.24, o = p.clone().lerp(e, t).add(V(r(-0.25, 0.25), r(0.05, 0.25), r(-0.25, 0.25))); clumps.push([o, h * r(0.085, 0.125), q()]); }
      }
      if (i === N - 1) clumps.push([p.clone().add(V(0, 0.2, 0)), h * 0.13, q()]);
    }
  };
  const rock = (s) => () => { const q = lcg(s), g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, 0.7 + 0.45 * q()); const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.62, p.getZ(i) * f); } g.computeVertexNormals(); return g; };

  /** 확정: 인스턴스 묶음. 다른 소품을 더 넣을 수 없다. cell 이 작을수록 화면 밖 묶음이 잘게 잘린다 */
  const finish = (cell = 200) => {
    let tris = 0;
    for (const [key, b] of batches) {
      const mat = mats[b.mat]; if (!mat) throw new Error(`룩 소품 재질 없음: ${b.mat} (${key})`);
      const cells = new Map(), cs = b.opts.cell ?? cell;
      b.xf.forEach((m, i) => { const k = `${Math.floor(m.elements[12] / cs)}|${Math.floor(m.elements[14] / cs)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
      for (const [ck, ids] of cells) {
        const im = new THREE.InstancedMesh(b.geo, mat, ids.length); im.name = `look_${key}@${ck}`;
        const tinted = b.tint.some(Boolean); ids.forEach((i, j) => { im.setMatrixAt(j, b.xf[i]); if (tinted) im.setColorAt(j, b.tint[i] ?? new THREE.Color(1, 1, 1)); });
        im.castShadow = b.opts.shadow !== false; im.receiveShadow = true; im.userData.lookMat = b.mat; im.computeBoundingSphere(); group.add(im);
        tris += ids.length * (b.geo.index ? b.geo.index.count : b.geo.attributes.position.count) / 3;
      }
    }
    group.updateMatrixWorld(true);
    return tris;
  };
  return { group, batches, R, rnd, UP, batch, put, at, rod, plank, lathe, slab, sack, sacks, cart, jar, jar2, lanterns, lamp, line, box, gray, brush, cloth, fires, brazier, clumps, pine, rock, finish };
}
