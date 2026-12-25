/**
 * src/look/props.js: 마당 시험의 소품 (look/trial1).
 *
 * 전부 눈에만 보인다: 충돌체와 관통 두께를 등록하지 않으므로 탄도와 엄폐 표는 그대로다. 사람과 총알이 지나간다.
 * 본편에 들이려면 표면 태그와 두께를 정해 콜라이더를 붙이고 coveraudit, chainaudit 을 다시 받아야 한다.
 * DOM 을 쓰지 않는다: gi/_bake.mjs 가 node 에서 같은 소품을 지어 빛을 굽는다. 잎 무늬만 브라우저에서 붙인다(foliage).
 */
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 고정 시드 난수: 전역 스트림(core/rng.js)을 건드리지 않는다 */
function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

export function buildProps(mats) {
  const group = new THREE.Group(); group.name = 'look_props';
  const R = lcg(20261225), rnd = (a, b) => a + (b - a) * R();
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

  /* ------------------------------------------------ 박석길: 남문에서 동헌 섬돌까지 */
  {
    const slab = (seed) => () => { // 귀퉁이가 뭉툭한 막돌 판
      const q = lcg(seed), n = 9, top = [], mid = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 0.5 / Math.max(Math.abs(c), Math.abs(s)) * (0.90 + 0.12 * q()); mid.push(V(c * k, 0.78 + 0.1 * q(), s * k)); top.push(V(c * k * 0.90, 1.0 - 0.12 * q(), s * k * 0.90)); }
      for (const p of [...top, ...mid]) p.y *= 0.034; // 두께는 미터로: 인스턴스 세로 배율은 1 근처
      const pos = [], tri = (a, b, c) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray()), cen = V(0, 0.034, 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, b0 = V(mid[i].x, -0.03, mid[i].z), b1 = V(mid[j].x, -0.03, mid[j].z); tri(cen, top[j], top[i]); tri(top[i], top[j], mid[j]); tri(top[i], mid[j], mid[i]); tri(mid[i], mid[j], b1); tri(mid[i], b1, b0); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    for (let z = 39; z > -17.1;) {
      const d = rnd(0.62, 0.95), n = R() < 0.5 ? 4 : 5; let x = -1.75 + rnd(-0.12, 0.12); const ws = Array.from({ length: n }, () => rnd(0.7, 1.3)), sum = ws.reduce((a, b) => a + b, 0);
      for (const w0 of ws) {
        const w = (w0 / sum) * 3.5, cx = x + w / 2, cz = z - d / 2; x += w; if (R() < 0.03) continue;
        const k = Math.floor(R() * 7), g = rnd(0.72, 1.12), c = new THREE.Color(g, g * rnd(0.97, 1.0), g * rnd(0.92, 0.99));
        put(batch(`slab${k}`, slab(900 + k * 17), 'PAVING', { shadow: false }), at(cx, 0.0, cz + rnd(-0.03, 0.03), rnd(-0.07, 0.07), V(w * 1.02, rnd(0.75, 1.25), d * 1.02)), c);
      }
      z -= d;
    }
  }

  /* ------------------------------------------------ 담장 기와: 안쪽 물매에 수키와 줄, 용마루 */
  {
    const tile = () => { // 반원 기와 + 아래 끝 막새
      const r = 0.062, L = 0.74, n = 7, pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, p = [r * Math.cos(a), r * Math.sin(a)], q = [r * Math.cos(b), r * Math.sin(b)]; tri([...p, 0], [...p, L], [...q, L]); tri([...p, 0], [...q, L], [...q, 0]); tri([0, 0, L], [...q, L], [...p, L].map((v) => v)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    const W = 44, tilt = 0.42, runs = [['x', -W, -44, 44, 1], ['x', W, -44, -3.9, -1], ['x', W, 3.9, 44, -1], ['z', -W, -43.4, 43.4, 1], ['z', W, -43.4, 43.4, -1]];
    for (const [ax, c, a, b, s] of runs) {
      for (let u = a + 0.15; u < b; u += 0.33) {
        const y = 1.996, off = 0.04 * s, b0 = batch('walltile', tile, 'ROOF_TILE', { shadow: false, cell: 22 }); // 물매 위 선: 마루(안쪽 0.04)에서 처마로
        if (ax === 'x') put(b0, at(u, y, c + off, s > 0 ? 0 : Math.PI, 1, tilt)); else put(b0, at(c + off, y, u, s > 0 ? Math.PI / 2 : -Math.PI / 2, 1, tilt));
      }
      const A = ax === 'x' ? V(a, 2.09, c) : V(c, 2.09, a), B = ax === 'x' ? V(b, 2.09, c) : V(c, 2.09, b); rod('ROOF_TILE', A, B, 0.10, 8);
    }
  }

  /* ------------------------------------------------ 볏섬 더미 */
  const sack = () => lathe([[0.0, -0.40], [0.10, -0.395], [0.165, -0.36], [0.200, -0.30], [0.214, -0.225], [0.196, -0.205], [0.214, -0.185], [0.222, -0.02], [0.204, 0.0], [0.222, 0.02], [0.214, 0.185], [0.196, 0.205], [0.214, 0.225], [0.200, 0.30], [0.165, 0.36], [0.10, 0.395], [0.0, 0.40]], 18);
  const sacks = (x, z, ry, rows) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 0.86 + rnd(-0.03, 0.03), w = rnd(-0.04, 0.04); put(batch('sack', sack, 'STRAW'), _m.compose(V(x + u * c + w * s, 0.205 + j * 0.355, z - u * s + w * c), _q.setFromEuler(new THREE.Euler(rnd(0, 6), ry + rnd(-0.05, 0.05), Math.PI / 2, 'YZX')), V(1, 1, 1)), new THREE.Color().setScalar(rnd(0.82, 1.1))); } });
  };
  sacks(11.6, -1.4, 0.5, [4, 3, 2]); sacks(12.2, -2.0, 0.5, [4]); sacks(-7.4, -8.6, -0.35, [3, 2]); sacks(17.2, 3.4, 1.2, [3, 2, 1]);
  sacks(-3.9, 9.6, 1.35, [3, 2]); sacks(8.4, 13.6, 0.1, [3, 2, 1]);

  /* ------------------------------------------------ 거마창(기병 막이) */
  const spikes = (x, z, ry, n = 5) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, w) => V(x + u * c + w * s, y, z - u * s + w * c), H = n * 0.29;
    rod('TIMBER', P(-H - 0.15, 0.62, 0), P(H + 0.15, 0.62, 0), 0.085, 9);
    for (let i = 0; i < n; i++) { const u = -H + 0.29 + i * 0.58 * (2 * H - 0.58) / (0.58 * (n - 1)), j = rnd(-0.04, 0.04); rod('TIMBER', P(u - 0.04, 0.0, -0.62), P(u + 0.04 + j, 1.42, 0.66), 0.043, 7, 0.25); rod('TIMBER', P(u + 0.07, 0.0, 0.62), P(u + 0.03 + j, 1.42, -0.66), 0.043, 7, 0.25); }
  };
  spikes(5.2, -7.4, 0.22); spikes(-12.8, 0.8, 1.15); spikes(-4.6, 21.5, 0.1); spikes(4.9, 24.0, -0.15);

  /* ------------------------------------------------ 달구지 */
  {
    const X = -8.2, Z = -3.8, ry = 0.75, c = Math.cos(ry), s = Math.sin(ry), P = (u, y, w) => V(X + u * c + w * s, y, Z - u * s + w * c), tip = (u, y) => y + u * 0.085; // 앞으로 기울어 멈췄다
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
  }

  /* ------------------------------------------------ 장독대 */
  {
    const jar = () => lathe([[0.0, 0.0], [0.17, 0.0], [0.24, 0.10], [0.305, 0.30], [0.315, 0.44], [0.28, 0.60], [0.215, 0.70], [0.225, 0.735], [0.25, 0.745], [0.25, 0.775], [0.12, 0.815], [0.055, 0.82], [0.05, 0.86], [0.0, 0.865]], 28);
    const spots = [[-15.6, -13.6, 1.15], [-14.8, -14.1, 1.0], [-14.1, -13.5, 0.8], [-15.1, -12.8, 0.75], [-14.3, -12.7, 0.62], [-16.3, -12.9, 0.85], [15.0, -13.4, 1.1], [15.8, -13.9, 0.95], [16.4, -13.1, 0.75], [15.5, -12.6, 0.62]];
    for (const [x, z, s] of spots) { const g = rnd(0.7, 1.15); put(batch('jar', jar, 'JAR'), at(x, 0, z, rnd(0, 6), s), new THREE.Color(g, g * 0.97, g * 0.94)); }
  }

  /* ------------------------------------------------ 깃대와 기, 청사초롱 줄 */
  const poles = [[-5.6, -4.2], [5.6, -4.2], [-5.6, -15.2], [5.6, -15.2], [-5.6, 12], [5.6, 12]];
  poles.forEach(([x, z], i) => {
    rod('TIMBER', V(x, 0, z), V(x, 7.4, z), 0.062, 10, 0.6); put(batch('polebase', () => lathe([[0, 0], [0.42, 0], [0.42, 0.22], [0.34, 0.34], [0, 0.34]], 8), 'GRANITE'), at(x, 0, z, 0.39));
    put(batch('finial', () => lathe([[0, 0], [0.05, 0.0], [0.085, 0.07], [0.05, 0.14], [0.018, 0.17], [0.012, 0.30], [0, 0.34]], 8), 'BRONZE', { shadow: false }), at(x, 7.38, z));
    if (i >= 4) return;
    // 긴 기: 가로대에 매달려 바람에 한 번 접힌 모양. 두 겹(앞뒤)
    const w = 0.95, h = 4.3, nx = 6, ny = 22, dir = x < 0 ? 1 : -1, red = i % 3 === 0, pos = [], idx = [], bpos = [];
    const f = (u, v) => V(x + dir * (0.10 + u * w), 6.95 - v * h, z + 0.16 * v * Math.sin(v * 7.5 + u * 2.2 + i * 1.7) + 0.07 * Math.sin(u * 5 + v * 3 + i) * (0.25 + v));
    for (let a = 0; a <= ny; a++) for (let b = 0; b <= nx; b++) pos.push(...f(b / nx, a / ny).toArray());
    for (let a = 0; a < ny; a++) for (let b = 0; b < nx; b++) { const k = a * (nx + 1) + b; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mats[red ? 'SILK_RED' : 'SILK_BLUE']); m.name = `look_banner_${i}`; m.castShadow = m.receiveShadow = true; group.add(m);
    // 가장자리 단
    const strip = (p) => { for (let k = 0; k < p.length - 1; k++) { const [a0, b0] = p[k], [a1, b1] = p[k + 1]; bpos.push(...a0.toArray(), ...b0.toArray(), ...a1.toArray(), ...b0.toArray(), ...b1.toArray(), ...a1.toArray()); } };
    for (const dz of [0.012, -0.012]) { strip(Array.from({ length: ny + 1 }, (_, k) => [f(0.80, k / ny).add(V(0, 0, dz)), f(1.0, k / ny).add(V(0, 0, dz))])); strip(Array.from({ length: nx + 1 }, (_, k) => [f(k / nx, 0.955).add(V(0, 0, dz)), f(k / nx, 1.0).add(V(0, 0, dz))])); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3)); bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, mats.SILK_GOLD); bm.name = `look_hem_${i}`; bm.castShadow = false; bm.receiveShadow = true; group.add(bm);
    rod('TIMBER', V(x - dir * 0.05, 7.0, z), V(x + dir * 1.12, 7.0, z), 0.022, 6);
  });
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
  line(V(-20.6, 4.75, -5.6), V(-5.6, 5.7, -4.2), 0.85, 7); line(V(-5.6, 5.7, -4.2), V(5.6, 5.7, -4.2), 0.65, 6); line(V(5.6, 5.7, -4.2), V(20.6, 4.75, -5.6), 0.85, 7);
  line(V(-5.6, 5.7, -15.2), V(-5.6, 5.7, -4.2), 0.6, 5); line(V(5.6, 5.7, -4.2), V(5.6, 5.7, -15.2), 0.6, 5);
  line(V(-5.6, 5.7, -4.2), V(-5.6, 5.7, 12), 0.95, 7); line(V(5.6, 5.7, 12), V(5.6, 5.7, -4.2), 0.95, 7);

  /* ------------------------------------------------ 담장 골목: 서쪽 담장과 초가 행랑 사이 (x -43.7 ~ -38.6, z 6 ~ 22) */
  {
    const WX = -43.62, HX = -38.62, EX = -39.75; // 담장 안면, 행랑 벽, 처마 끝
    const box = (mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, tint = null) => put(batch(`box_${mat}`, () => new THREE.BoxGeometry(1, 1, 1), mat), _m.compose(V(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(w, h, d)), tint);
    const gray = (a, b) => new THREE.Color().setScalar(rnd(a, b));
    // 처마 밑 장작 두 무더기: 마구리가 골목을 본다
    for (const [z0, z1, h] of [[15.0, 18.9, 1.35], [8.0, 10.6, 1.0]]) {
      for (let y = 0.085, r = 0; y < h; y += 0.142, r++) for (let z = z0 + (r % 2) * 0.08; z < z1; z += 0.163) { const rr = rnd(0.062, 0.083), x = -39.28 + rnd(-0.045, 0.045); rod(R() < 0.35 ? 'TIMBER' : 'BARK', V(x, y + rnd(-0.008, 0.008), z + rnd(-0.01, 0.01)), V(x + 0.62, y, z + rnd(-0.02, 0.02)), rr, 7); }
      for (const z of [z0 - 0.12, z1 + 0.06]) { rod('TIMBER', V(-39.2, 0, z), V(-39.2, h + 0.25, z), 0.045, 7); rod('TIMBER', V(-38.75, 0, z), V(-38.75, h + 0.25, z), 0.045, 7); }
    }
    // 담장 밑 장독 줄과 받침돌
    const jar2 = () => lathe([[0.0, 0.0], [0.17, 0.0], [0.24, 0.10], [0.305, 0.30], [0.315, 0.44], [0.28, 0.60], [0.215, 0.70], [0.225, 0.735], [0.25, 0.745], [0.25, 0.775], [0.12, 0.815], [0.055, 0.82], [0.05, 0.86], [0.0, 0.865]], 32);
    for (const [x, z, s] of [[-43.10, 15.6, 1.28], [-43.15, 14.7, 1.15], [-42.38, 15.2, 0.95], [-43.18, 13.9, 0.92], [-42.50, 14.3, 0.72], [-42.05, 14.75, 0.55], [-43.14, 9.4, 1.2], [-42.45, 9.0, 0.85], [-43.18, 8.5, 1.0]]) { const g = rnd(0.7, 1.15); box('GRANITE', x, 0.03, z, 0.62 * s, 0.09, 0.62 * s, rnd(0, 1.5)); put(batch('jar2', jar2, 'JAR'), at(x, 0.07, z, rnd(0, 6), s), new THREE.Color(g, g * 0.97, g * 0.94)); }
    // 볏섬, 말아 세운 멍석, 처마 밑 메주와 시래기
    sacks(-42.95, 11.6, 1.52, [3, 2, 1]); sacks(-39.35, 20.7, 1.6, [2, 1]);
    for (const [z, L, l] of [[17.4, 1.75, 0.34], [17.75, 1.6, 0.42], [12.9, 1.7, 0.36]]) { const a = V(WX + 0.52 + l * 0.3, 0.02, z), b = V(WX + 0.10, L, z + 0.05); rod('STRAW', a, b, 0.12, 12); for (const t of [0.25, 0.75]) rod('TIMBER', a.clone().lerp(b, t - 0.01), a.clone().lerp(b, t + 0.01), 0.126, 12); }
    rod('TIMBER', V(EX + 0.45, 2.36, 8.2), V(EX + 0.45, 2.36, 19.6), 0.030, 7);
    for (let z = 11.4, i = 0; z < 14.6; z += 0.30, i++) { const y = 2.02 - (i % 2) * 0.10; rod('STRAW', V(EX + 0.45, 2.36, z), V(EX + 0.45, y, z), 0.011, 4); box('MEJU', EX + 0.45, y - 0.11, z, 0.155, 0.20, 0.215, rnd(-0.3, 0.3), 0, rnd(-0.08, 0.08), gray(0.8, 1.15)); rod('STRAW', V(EX + 0.45, y - 0.22, z - 0.11), V(EX + 0.45, y, z - 0.10), 0.010, 4); }
    for (let z = 15.3; z < 19.4; z += 0.17) { const L = rnd(0.42, 0.72); rod(R() < 0.5 ? 'STRAW' : 'GREENS', V(EX + 0.45, 2.36 - L, z + rnd(-0.03, 0.03)), V(EX + 0.45, 2.37, z), rnd(0.055, 0.085), 6, 0.30); }
    // 벽에 건 키와 삿갓, 기대 둔 사다리와 지게
    for (const [z, y, s] of [[13.6, 1.62, 0.30], [12.7, 1.35, 0.24], [11.9, 1.70, 0.27]]) put(batch('hat', () => lathe([[1.0, 0.0], [0.96, 0.05], [0.5, 0.34], [0.08, 0.60], [0.0, 0.62]], 20), 'STRAW'), _m.compose(V(HX - 0.02, y, z), _q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2, 'YXZ')), V(s, s, s)), gray(0.75, 1.05));
    const lad = (u, v) => V(-41.00 + u * 1.05, u * 2.86, 7.35 + v); for (const v of [-0.21, 0.21]) rod('TIMBER', lad(0, v), lad(1.1, v * 0.85), 0.032, 7, 0.85); for (let k = 1; k < 9; k++) rod('TIMBER', lad(k * 0.115, -0.23), lad(k * 0.115, 0.23), 0.019, 6);
    { const J = (u, y, w) => V(WX + 0.50 - y * 0.24 + w, y, 19.3 + u); // 지게
      for (const s of [-1, 1]) { rod('TIMBER', J(s * 0.30, 0, 0), J(s * 0.11, 1.32, 0), 0.030, 7, 0.8); rod('TIMBER', J(s * 0.245, 0.42, 0), J(s * 0.26, 0.66, 0.62), 0.024, 6, 0.6); } for (const y of [0.30, 0.62, 0.95, 1.18]) rod('TIMBER', J(-0.30 + y * 0.14, y, 0), J(0.30 - y * 0.14, y, 0), 0.019, 6);
      for (let k = 0; k < 11; k++) rod('BARK', J(-0.62 + rnd(-0.1, 0.1), 0.62 + (k % 4) * 0.075, 0.10 + (k % 3) * 0.13), J(0.62 + rnd(-0.1, 0.1), 0.60 + (k % 4) * 0.075, 0.12 + (k % 3) * 0.13), rnd(0.018, 0.032), 5, 0.6); }
    // 물받이 돌 줄과 드문 디딤돌
    for (let z = 6.6; z < 22; z += rnd(0.30, 0.46)) put(batch('slab2', () => new THREE.IcosahedronGeometry(0.5, 1), 'GRANITE', { shadow: false }), at(-39.86 + rnd(-0.05, 0.05), 0.0, z, rnd(0, 6), V(rnd(0.26, 0.36), 0.13, rnd(0.34, 0.46))), gray(0.65, 1.0));
    for (let z = 23.4, k = 0; z > 6.0; z -= rnd(0.72, 0.92), k++) put(batches.get(`slab${k % 7}`) ?? batches.get('slab0'), at(-41.35 + rnd(-0.22, 0.22), 0.0, z, rnd(0, 6), V(rnd(0.62, 0.95), rnd(0.9, 1.3), rnd(0.52, 0.72))), gray(0.72, 1.05));
    // 흩어진 볏짚
    for (let k = 0; k < 230; k++) { const x = R() < 0.6 ? rnd(-40.5, -38.9) : rnd(-43.4, -40), z = rnd(6.5, 23), a = rnd(0, 6.28), L = rnd(0.05, 0.16); rod('STRAW', V(x - Math.cos(a) * L, 0.012 + rnd(0, 0.012), z - Math.sin(a) * L), V(x + Math.cos(a) * L, 0.012 + rnd(0, 0.02), z + Math.sin(a) * L), 0.0045, 3); }
    // 골목 끝 사립문: 싸리 울타리, 반쯤 열린 문짝
    const brush = (a, b, h) => { const n = Math.round(a.distanceTo(b) / 0.055); for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, k / n).add(V(rnd(-0.03, 0.03), 0, rnd(-0.03, 0.03))); rod(R() < 0.5 ? 'BARK' : 'TIMBER', p, p.clone().add(V(rnd(-0.05, 0.05), h * rnd(0.86, 1.1), rnd(-0.05, 0.05))), rnd(0.011, 0.019), 5, 0.5); } for (const y of [0.35, 0.95, 1.5]) for (const o of [-0.035, 0.035]) rod('TIMBER', a.clone().add(V(0, y, o)), b.clone().add(V(0, y, o)), 0.018, 5); };
    brush(V(WX, 0, 5.6), V(-42.2, 0, 5.6), 1.75); brush(V(-40.5, 0, 5.6), V(-38.8, 0, 5.6), 1.75); brush(V(-42.2, 0.06, 5.6), V(-41.75, 0.06, 6.7), 1.6);
    for (const x of [-42.2, -40.5]) rod('TIMBER', V(x, 0, 5.6), V(x, 2.7, 5.6), 0.075, 9, 0.9);
    for (const z of [5.35, 5.85]) rod('TIMBER', V(-42.75, 2.62, z), V(-39.95, 2.62, z), 0.045, 7); for (let k = 0; k < 9; k++) rod('STRAW', V(-42.7 + k * 0.335, 2.70, 4.95), V(-42.7 + k * 0.335, 2.98, 5.62), 0.17, 8, 0.8), rod('STRAW', V(-42.7 + k * 0.335, 2.70, 6.25), V(-42.7 + k * 0.335, 2.98, 5.58), 0.17, 8, 0.8);
    // 빨랫줄: 무명과 쪽빛 천
    const cloth = (a, b, u0, u1, drop, mat, seed) => { const nx = 8, ny = 10, pos = [], idx = []; const f = (u, v) => { const t = u0 + (u1 - u0) * u; return a.clone().lerp(b, t).add(V(0.05 * Math.sin(u * 9 + seed) * v, -0.30 * 4 * t * (1 - t) - v * drop, 0.10 * v * Math.sin(u * 7 + seed * 2) + 0.05 * v)); }; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(...f(i / nx, j / ny).toArray()); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mats[mat]); m.name = `look_cloth_${seed}`; m.castShadow = m.receiveShadow = true; group.add(m); };
    { const a = V(WX + 0.05, 3.05, 13.0), b = V(EX, 2.95, 12.6); for (let k = 0; k < 12; k++) { const g = (t) => a.clone().lerp(b, t).add(V(0, -1.2 * t * (1 - t), 0)); rod('TIMBER', g(k / 12), g((k + 1) / 12), 0.008, 4); } rod('TIMBER', V(WX + 0.05, 1.9, 13.0), V(WX + 0.05, 3.1, 13.0), 0.035, 7); cloth(a, b, 0.12, 0.38, 1.05, 'COTTON', 1); cloth(a, b, 0.41, 0.60, 0.80, 'SILK_BLUE', 2); cloth(a, b, 0.64, 0.86, 1.15, 'COTTON', 3); }
    // 골목 등: 줄 셋, 벽걸이 둘
    for (const [z, n] of [[20.2, 4], [16.4, 3], [9.4, 3]]) { rod('TIMBER', V(WX + 0.02, 1.9, z), V(WX + 0.02, 3.6, z), 0.04, 7); line(V(WX + 0.02, 3.55, z), V(EX + 0.1, 3.30, z - 0.4), 0.16, n); }
    lamp(V(-41.35, 2.32, 5.95), 1.35);
  }

  /* ------------------------------------------------ 화로 셋: 정료대 위 하나, 섬돌 양옆 둘 */
  const fires = [];
  const brazier = (x, y0, z, leg) => {
    if (leg) for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; rod('IRON', V(x + 0.34 * Math.cos(a), y0, z + 0.34 * Math.sin(a)), V(x + 0.13 * Math.cos(a), y0 + leg + 0.05, z + 0.13 * Math.sin(a)), 0.020, 6); }
    const y = y0 + leg; put(batch('bowl', () => lathe([[0, 0], [0.12, 0.0], [0.27, 0.10], [0.335, 0.22], [0.355, 0.225], [0.345, 0.245], [0.300, 0.235], [0.24, 0.12], [0, 0.09]], 16), 'IRON'), at(x, y, z));
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; rod('CHAR', V(x + 0.22 * Math.cos(a), y + 0.16, z + 0.22 * Math.sin(a)), V(x - 0.05 * Math.cos(a + 0.5), y + 0.50, z - 0.05 * Math.sin(a + 0.5)), 0.036, 6); }
    fires.push(V(x, y + 0.26, z));
  };
  brazier(0, 1.38, -2, 0.06); brazier(-3.1, 0, -16.6, 1.05); brazier(3.1, 0, -16.6, 1.05);

  /* ------------------------------------------------ 소나무: 굽은 줄기 + 층진 솔가지 */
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
  [[-16.5, -21.5, 8.5, 0.35, 11], [15.8, -20.5, 9.5, 0.30, 23], [-30, -49, 12, 0.2, 31], [-20, -51, 14, 0.25, 37], [-11, -49, 11, 0.3, 41], [12, -50, 13, 0.2, 43], [21, -48.5, 11, 0.3, 47], [31, -51, 14, 0.2, 53], [40, -49, 12, 0.3, 59], [-40, -48.5, 13, 0.25, 61], [-50, -22, 13, 0.25, 67], [-49, -34, 12, 0.3, 71], [50, -20, 13, 0.25, 73], [49, -33, 14, 0.2, 79], [-49, 4, 12, 0.25, 83], [50, 6, 12, 0.3, 89]].forEach((a) => pine(...a));

  /* ------------------------------------------------ 잔돌과 풀포기 자리 */
  const rock = (s) => () => { const q = lcg(s), g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, 0.7 + 0.45 * q()); const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.62, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 150; i++) { const s = i < 60 ? rnd(0.03, 0.07) : rnd(0.05, 0.16), e = i < 60 ? [rnd(-16, 16), rnd(-14, 26)] : [rnd(-42, 42), -43.2 + rnd(0, 0.9)]; if (i >= 105) e.reverse(), (e[0] = i % 2 ? -43.2 + rnd(0, 0.9) : 43.2 - rnd(0, 0.9)), (e[1] = rnd(-42, 20)); const g = rnd(0.7, 1.05); put(batch(`rock${i % 3}`, rock(5 + (i % 3)), 'GRANITE', { shadow: i >= 60 }), at(e[0], s * 0.15, e[1], rnd(0, 6), s), new THREE.Color(g, g, g * 0.97)); }
  const tufts = [];
  for (let i = 0; i < 420; i++) { const side = i % 4; tufts.push(side === 0 ? [rnd(-43, 43), -43.45 + rnd(0, 0.5)] : side === 1 ? [-43.45 + rnd(0, 0.5), rnd(-43, 30)] : side === 2 ? [43.45 - rnd(0, 0.5), rnd(-43, 30)] : R() < 0.5 ? [rnd(-10, 10), -30.2 - rnd(0, 0.35)] : [(R() < 0.5 ? -1 : 1) * (1.85 + rnd(0, 0.25)), rnd(-16, 38)]); }

  /* ------------------------------------------------ 확정: 인스턴스 묶음 */
  let tris = 0;
  for (const [key, b] of batches) {
    const mat = mats[b.mat]; if (!mat) throw new Error(`룩 소품 재질 없음: ${b.mat} (${key})`);
    const cells = new Map(), cs = b.opts.cell ?? 200;
    b.xf.forEach((m, i) => { const k = `${Math.floor(m.elements[12] / cs)}|${Math.floor(m.elements[14] / cs)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
    for (const [ck, ids] of cells) {
      const im = new THREE.InstancedMesh(b.geo, mat, ids.length); im.name = `look_${key}@${ck}`;
      const tinted = b.tint.some(Boolean); ids.forEach((i, j) => { im.setMatrixAt(j, b.xf[i]); if (tinted) im.setColorAt(j, b.tint[i] ?? new THREE.Color(1, 1, 1)); });
      im.castShadow = b.opts.shadow !== false; im.receiveShadow = true; im.userData.lookMat = b.mat; im.computeBoundingSphere(); group.add(im);
      tris += ids.length * (b.geo.index ? b.geo.index.count : b.geo.attributes.position.count) / 3;
    }
  }
  group.updateMatrixWorld(true);
  return { group, lanterns, fires, clumps, tufts, tris };
}
