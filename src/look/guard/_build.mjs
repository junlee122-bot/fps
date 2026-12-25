/**
 * src/look/guard/_build.mjs: 조선 군졸 (look/trial1). 자세 둘(서서 겨눔, 무릎 꿇고 겨눔)을 굳힌 메시로 낸다.
 *   node src/look/guard/_build.mjs --cache <Male_Adult_09.fbx 와 m017_*.tga 폴더> --tools <도구 node_modules 폴더>
 *
 * 얼굴과 머리카락만 Microsoft Rocketbox Male_Adult_09 (MIT). 옷은 구군복을 본떠 거리장으로 빚는다: 전립, 검은 전복, 붉은 동달이 소매, 남색 전대, 흰 행전, 검은 신.
 * 총과 손은 1인칭 카빈(gun/carbine.bin)을 그대로 줄여 쓴다. 총구는 -Z, 발바닥은 y = 0.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import * as THREE from 'three';
import gunInfo from '../gun/carbine.js';
import { cone, smin, mesh } from '../_shape.mjs';
const arg = (k) => process.argv[process.argv.indexOf(k) + 1], here = path.dirname(fileURLToPath(import.meta.url)), src = arg('--cache');
const req = createRequire(path.join(arg('--tools'), 'x.js')), { MeshoptSimplifier } = await import(pathToFileURL(req.resolve('meshoptimizer')).href), sharp = req('sharp'); await MeshoptSimplifier.ready;
const V = (x, y, z) => new THREE.Vector3(x, y, z), SIGHT = 0.108;

/* ------------------------------------------------ 받은 얼굴 */
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
const fb = readFileSync(path.join(src, 'Male_Adult_09.fbx')), fbx = new FBXLoader().parse(fb.buffer.slice(fb.byteOffset, fb.byteOffset + fb.byteLength), ''); fbx.updateMatrixWorld(true);
const EYE = V(3.2, 168.6, -10.6); // 얼굴을 -Z 로 돌린 뒤의 오른눈 (cm)
const face = { HEAD: [], HAIR: [] };
fbx.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (const gr of g.groups) { const k = gr.materialIndex === 1 ? 'HEAD' : gr.materialIndex === 2 ? 'HAIR' : null; if (!k) continue;
    for (let i = gr.start; i < gr.start + gr.count; i += 3) { const t = [0, 1, 2].map((j) => { const a = V(0, 0, 0).fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld), b = V(0, 0, 0).fromBufferAttribute(n, i + j).applyMatrix3(nm).normalize(); return { p: V(-a.x, a.y, -a.z).sub(EYE).multiplyScalar(0.01), n: V(-b.x, b.y, -b.z), u: [uv.getX(i + j), uv.getY(i + j)] }; }); if (Math.max(...t.map((v) => v.p.y)) > -0.235) face[k].push(...t); } } });

/* ------------------------------------------------ 줄이기와 묶기 */
function weld(list) { const map = new Map(), P = [], N = [], U = [], idx = []; for (const { p, n, u = [0, 0] } of list) { const k = [p.x, p.y, p.z].map((v) => Math.round(v * 2e4)).join() + '|' + [n.x, n.y, n.z].map((v) => Math.round(v * 12)).join() + '|' + u.map((v) => Math.round(v * 2048)).join(); let i = map.get(k); if (i === undefined) { i = P.length / 3; map.set(k, i); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(...u); } idx.push(i); } return { P: Float32Array.from(P), N: Float32Array.from(N), U: Float32Array.from(U), idx: Uint32Array.from(idx) }; }
function thin(m, tris, err = 0.05) { if (m.idx.length / 3 <= tris) return m; const at = new Float32Array(m.P.length / 3 * 5); for (let i = 0; i < m.P.length / 3; i++) { at.set(m.N.subarray(i * 3, i * 3 + 3), i * 5); at.set(m.U.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.P, 3, at, 5, [0.02, 0.02, 0.02, 0.5, 0.5], null, tris * 3, err, []); const used = new Map(), P = [], N = [], U = [], out = []; for (const i of idx) { let j = used.get(i); if (j === undefined) { j = P.length / 3; used.set(i, j); P.push(...m.P.subarray(i * 3, i * 3 + 3)); N.push(...m.N.subarray(i * 3, i * 3 + 3)); U.push(...m.U.subarray(i * 2, i * 2 + 2)); } out.push(j); } return { P: Float32Array.from(P), N: Float32Array.from(N), U: Float32Array.from(U), idx: Uint32Array.from(out) }; }
const fromGeo = (g, mat = null) => { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, o = []; for (let i = 0; i < p.count; i++) { const a = V(0, 0, 0).fromBufferAttribute(p, i), b = V(0, 0, 0).fromBufferAttribute(n, i); if (mat) { a.applyMatrix4(mat); b.transformDirection(mat); } o.push({ p: a, n: b }); } return o; };
const gunBuf = readFileSync(path.join(here, '../gun/carbine.bin')), gb = gunBuf.buffer.slice(gunBuf.byteOffset, gunBuf.byteOffset + gunBuf.byteLength);
const gunPart = (name) => { const g = gunInfo.groups.find((q) => q.mat === name), P = new Float32Array(gb, g.off[0], g.vertices * 3), N = new Int8Array(gb, g.off[1], g.vertices * 4), I = g.vertices > 65535 ? new Uint32Array(gb, g.off[4], g.triangles * 3) : new Uint16Array(gb, g.off[4], g.triangles * 3); return Array.from(I, (i) => ({ p: V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), n: V(N[i * 4], N[i * 4 + 1], N[i * 4 + 2]).normalize() })); };

/* ------------------------------------------------ 몸과 옷 */
const table = (rows) => (y) => { if (y <= rows[0][0]) return rows[0].slice(1); for (let i = 1; i < rows.length; i++) if (y <= rows[i][0]) { const a = rows[i - 1], b = rows[i]; let t = (y - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t); } return rows.at(-1).slice(1); };
function figure(kneel) {
  const D = kneel ? -0.47 : 0, y0 = 1.47 + D, parts = {}, add = (m, list) => (parts[m] ??= []).push(list);
  const r = V(0.857, 0, 0.515), f = V(0.515, 0, -0.857); // 가슴은 오른쪽 앞을 본다 (왼어깨가 앞)
  // y, 가운데 x z, 반너비, 반두께
  const body = table(kneel
    ? [[0.02, 0.00, 0.33, 0.40, 0.36], [0.20, -0.01, 0.34, 0.35, 0.31], [0.40, -0.02, 0.36, 0.25, 0.22], [0.53, -0.04, 0.37, 0.182, 0.150], [0.64, -0.05, 0.365, 0.190, 0.150], [0.79, -0.075, 0.350, 0.205, 0.152], [0.89, -0.080, 0.345, 0.198, 0.136], [0.965, -0.070, 0.335, 0.150, 0.102], [1.03, -0.045, 0.315, 0.066, 0.066]]
    : [[0.34, -0.03, 0.34, 0.335, 0.300], [0.60, -0.03, 0.35, 0.285, 0.250], [0.85, -0.04, 0.37, 0.220, 0.190], [1.00, -0.045, 0.375, 0.178, 0.150], [1.11, -0.055, 0.365, 0.188, 0.150], [1.26, -0.075, 0.350, 0.205, 0.152], [1.36, -0.080, 0.345, 0.198, 0.136], [1.435, -0.070, 0.335, 0.150, 0.102], [1.50, -0.045, 0.315, 0.066, 0.066]]);
  const waist = 1.0 + D, hem = kneel ? 0.03 : 0.34, top = 1.49 + D, neck = V(-0.045, 0, 0.315);
  const knees = kneel ? [V(-0.185, 0.47, 0.01), V(0.10, 0.10, 0.38)] : [V(-0.165, 0.53, 0.165), V(0.095, 0.50, 0.475)], thighs = knees.map((k) => cone(V(-0.045 + (k.x + 0.045) * 0.25, waist - 0.12, 0.375 + (k.z - 0.375) * 0.25), k, 0.115, 0.098));
  const core = (p, inset, slit) => {
    const [cx, cz, a0, b0] = body(p.y), x = p.x - cx, z = p.z - cz, u = x * r.x + z * r.z, w = x * f.x + z * f.z, th = Math.atan2(u, w), low = Math.min(1, Math.max(0, (waist - p.y) / (waist - 0.3)));
    const pl = low > 0 ? low * 0.020 * (Math.sin(th * 15 + 1.6 * Math.sin(th * 2 + 0.7)) + 0.35 * Math.sin(th * 31 + p.y * 9)) : 0.0035 * Math.sin(p.y * 46 + 3.1 * Math.sin(th * 2 + 1.3)) + 0.003 * Math.sin(th * 7 + p.y * 21);
    const a = a0 - inset, b = b0 - inset, k = Math.hypot(u / a, w / b); let d = (k - 1) * Math.min(a, b) * (0.5 + 0.5 * k / Math.max(k, 1)) - pl; d *= 0.8;
    if (low > 0 && inset >= 0) for (const t of thighs) d = smin(d, t(p) + inset - pl * 0.4, 0.10); // 허벅지와 무릎이 자락을 민다
    if (slit && low > 0.02) d = Math.max(d, 0.055 + low * 0.10 - Math.abs(th) * Math.max(0.05, Math.hypot(u, w)) * (w > 0 ? 1 : 0) - (w > 0 ? 0 : 9)); // 앞자락이 갈라진다
    return d;
  };
  const capY = (d, p, lo, hi) => Math.max(d, lo - p.y, p.y - hi);
  const box = [V(-0.55, hem - 0.06, -0.12), V(0.50, top + 0.03, 0.82)];
  const vest = (p) => { const d = capY(core(p, 0, true), p, hem, top - 0.035); const nx = p.x + 0.045, nz = p.z - 0.315, v = 0.112 + (1.45 + D - p.y) * -0.35 - Math.hypot(nx, nz); return p.y > 1.30 + D ? Math.max(d, v * 0.8) : d; };
  add('FELT', thin(weld(fromGeo(mesh(vest, box[0], box[1], 0.0125))), 9000));
  add('SILK_RED', thin(weld(fromGeo(mesh((p) => capY(core(p, 0.014, false), p, hem - 0.05 * (kneel ? 0 : 1), top - 0.01), box[0], V(0.5, top + 0.02, 0.82), 0.016))), 3000));
  add('SILK_BLUE', thin(weld(fromGeo(mesh((p) => Math.max(core(p, -0.012, false), Math.abs(p.y - waist - 0.012 * Math.sin(p.x * 14)) - 0.048), V(-0.36, waist - 0.09, 0.05), V(0.28, waist + 0.09, 0.70), 0.011))), 1200));
  { const g = new THREE.LatheGeometry([[0.070, 0.030], [0.076, 0.036], [0.082, 0.030], [0.108, -0.030], [0.104, -0.036], [0.094, -0.030]].map(([a, b]) => new THREE.Vector2(a, b)), 24); g.applyMatrix4(new THREE.Matrix4().compose(V(-0.047, 1.462 + D, 0.312), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.20, 0, 0.05)), V(1, 1, 1))); add('COTTON', weld(fromGeo(g))); } // 흰 동정
  // 전대 자락 둘, 어깨띠와 가죽 주머니
  const front = (u, y, o) => { const [cx, cz, , b] = body(y), a = body(y)[2]; const w = Math.sqrt(Math.max(0, 1 - (u / a) ** 2)) * b + o; return V(cx + r.x * u + f.x * w, y, cz + r.z * u + f.z * w); };
  const slab = (pts, w, t) => { const o = []; const q = (a, b, c, d) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const v of [a, b, c, a, c, d]) o.push({ p: v, n }); }; for (let i = 0; i < pts.length - 1; i++) { const e = r.clone().multiplyScalar(w / 2), g = f.clone().multiplyScalar(t); const [a, b] = [pts[i], pts[i + 1]], A = [a.clone().sub(e), a.clone().add(e), b.clone().add(e), b.clone().sub(e)], B = A.map((v) => v.clone().add(g)); q(B[0], B[3], B[2], B[1]); q(A[0], B[0], B[1], A[1]); q(A[0], A[3], B[3], B[0]); q(A[1], B[1], B[2], A[2]); q(A[3], A[2], B[2], B[3]); } return o; };
  const drop = kneel ? 0.30 : 0.44; for (const [u, l] of [[-0.075, 1], [-0.025, 0.82]]) add('SILK_BLUE', weld(slab(Array.from({ length: 7 }, (_, i) => front(u + 0.006 * Math.sin(i * 1.7), waist - 0.02 - (i / 6) * drop * l, 0.030 + 0.012 * Math.sin(i * 1.3))), 0.048, 0.007)));
  const sn = r.clone().multiplyScalar(0.62).add(V(0, 0.78, 0)).normalize(), sc = V(-0.07, 1.22 + D, 0.355); // 왼어깨에서 오른 허리로
  add('BOOT', thin(weld(fromGeo(mesh((p) => { const s = (p.x - sc.x) * sn.x + (p.y - sc.y) * sn.y + (p.z - sc.z) * sn.z; return Math.max(core(p, -0.010, false), Math.abs(s) - 0.022, waist + 0.03 - p.y, p.y - 1.42 - D); }, V(-0.36, waist, 0.05), V(0.26, 1.46 + D, 0.66), 0.0095))), 900));
  const rb = (c, w, h, d) => (p) => { const x = p.x - c.x, z = p.z - c.z, u = Math.abs(x * r.x + z * r.z) - w, v = Math.abs(p.y - c.y) - h, q = Math.abs(x * f.x + z * f.z) - d; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(q, 0)) + Math.min(Math.max(u, v, q), 0) - 0.010; };
  for (const u of [0.055, 0.125, -0.145]) { const c = front(u, waist - 0.005, 0.040); add('BOOT', thin(weld(fromGeo(mesh(rb(c, 0.022, 0.044, 0.016), c.clone().addScalar(-0.09), c.clone().addScalar(0.09), 0.009))), 260)); }
  // 소매: 팔꿈치에서 어깨까지. 팔뚝은 1인칭 소매를 물려받는다
  const G = V(0, y0, 0), eL = V(-0.215, -0.290, 0.150).add(G), eR = V(0.150, -0.290, 0.440).add(G), sL = V(-0.245, 1.372 + D, 0.245), sR = V(0.092, 1.372 + D, 0.445);
  for (const [e, s, k] of [[eL, sL, 1], [eR, sR, 2]]) { const ax = s.clone().sub(e).normalize(), c = cone(e.clone().addScaledVector(ax, -0.012), s, 0.071, 0.080), sh = cone(s, s.clone().lerp(V(-0.075, 1.385 + D, 0.345), 0.45), 0.080, 0.085); const F = (p) => { const t = p.clone().sub(e).dot(ax); return smin(c(p), sh(p), 0.05) - 0.006 * Math.sin(t * 62 + 2.4 * Math.sin(p.x * 21 + k) + p.z * 17) - 0.003 * Math.sin(t * 120 + p.y * 40); }; const lo = e.clone().min(s).addScalar(-0.13), hi = e.clone().max(s).addScalar(0.15); add('SILK_RED', thin(weld(fromGeo(mesh(F, lo, hi, 0.0115))), 2400)); }
  // 다리: 흰 행전, 검은 신
  const legs = kneel ? [[V(-0.187, 0.44, 0.01), V(-0.215, 0.10, 0.03), V(-0.215, 0.045, 0.08), V(-0.20, 0.034, -0.13)], [V(0.10, 0.08, 0.36), V(0.17, 0.08, 0.74), V(0.17, 0.12, 0.80), V(0.19, 0.035, 0.90)]] : [[V(-0.170, 0.48, 0.165), V(-0.205, 0.10, 0.085), V(-0.205, 0.047, 0.125), V(-0.19, 0.034, -0.090)], [V(0.10, 0.49, 0.48), V(0.145, 0.10, 0.64), V(0.135, 0.047, 0.685), V(0.255, 0.034, 0.510)]];
  legs.forEach(([k, an, h, t], i) => {
    const ax = an.clone().sub(k).normalize(), shin = cone(k, an, 0.078, 0.050); add('COTTON', thin(weld(fromGeo(mesh((p) => { const s = p.clone().sub(k).dot(ax); return shin(p) - 0.0035 * Math.sin(s * 95 + p.x * 20) - (s < 0.12 ? 0.012 * (0.12 - s) / 0.12 : 0); }, k.clone().min(an).addScalar(-0.12), k.clone().max(an).addScalar(0.12), 0.012))), 1100));
    const foot = cone(h, t, 0.047, 0.036), col = cone(an.clone().add(V(0, 0.03, 0)), h, 0.056, 0.046); add('BOOT', thin(weld(fromGeo(mesh((p) => Math.max(smin(foot(p), col(p), 0.03), kneel && i ? -9 : 0.002 - p.y), h.clone().min(t).min(an).addScalar(-0.08), h.clone().max(t).max(an).addScalar(0.10), 0.0095))), 800));
  });
  // 얼굴, 전립: 오른눈을 조준선에 놓고 뺨을 개머리판으로 기울인다
  const H = new THREE.Matrix4().compose(V(0, y0 + SIGHT, 0.205), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0.06, -0.15, 'YXZ')), V(1, 1, 1)), xf = (l) => l.map(({ p, n, u }) => ({ p: p.clone().applyMatrix4(H), n: n.clone().transformDirection(H), u }));
  add('HEAD', thin(weld(xf(face.HEAD)), 1e9)); add('HAIR', weld(xf(face.HAIR)));
  const HM = H.clone().multiply(new THREE.Matrix4().compose(V(-0.032, 0.062, 0.098), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.07, 0, 0)), V(1, 1, 1.12)));
  const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg); return g; }, putH = (mat, g, tris = 1e9) => add(mat, thin(weld(fromGeo(g, HM)), tris));
  putH('FELT', lathe([[0.098, -0.012], [0.150, -0.020], [0.212, -0.030], [0.217, -0.026], [0.214, -0.021], [0.160, -0.008], [0.116, 0.004], [0.111, 0.030], [0.106, 0.070], [0.088, 0.104], [0.050, 0.122], [0.0, 0.127]], 28)); // 전립: 둥근 모자집과 넓은 챙
  putH('BRONZE', lathe([[0.1125, 0.002], [0.1150, 0.004], [0.1140, 0.018], [0.1110, 0.020]], 28)); putH('BRONZE', lathe([[0.010, 0.124], [0.014, 0.134], [0.009, 0.146], [0.013, 0.152], [0.0, 0.164]], 8));
  const tuft = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 0.35 + 0.65 * ((i * 0.618) % 1), p0 = V(0, 0.150, 0), p1 = V(0.045 * Math.cos(a) * q, 0.158, 0.045 * Math.sin(a) * q + 0.02), p2 = V(0.115 * Math.cos(a) * q, 0.085, 0.115 * Math.sin(a) * q + 0.055); for (const [s, e, ra, rb2] of [[p0, p1, 0.005, 0.007], [p1, p2, 0.007, 0.003]]) { const d = e.clone().sub(s), L = d.length(), g = new THREE.CylinderGeometry(rb2, ra, L, 4, 1, true); g.applyMatrix4(new THREE.Matrix4().compose(s.clone().add(e).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); tuft.push(...fromGeo(g, HM)); } } add('SILK_RED', weld(tuft)); // 붉은 상모
  const beads = []; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, g = new THREE.IcosahedronGeometry(i % 3 === 1 ? 0.0085 : 0.0055, 0); g.translate(s * (0.100 - 0.070 * t * t), -0.020 - 0.215 * t + 0.02 * t * t, -0.030 - 0.035 * t); beads.push(...fromGeo(g, HM)); if (i) { const P = (q) => V(s * (0.100 - 0.070 * q * q), -0.020 - 0.215 * q + 0.02 * q * q, -0.030 - 0.035 * q), a = P((i - 1) / 8), b = P(t), d = b.clone().sub(a), c = new THREE.CylinderGeometry(0.0022, 0.0022, d.length(), 4, 1, true); c.applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); beads.push(...fromGeo(c, HM)); } } add('BRONZE', weld(beads)); // 밀화 갓끈
  // 총, 손, 팔뚝
  const GM = new THREE.Matrix4().makeTranslation(0, y0, 0); const g2 = (name) => gunPart(name).map(({ p, n }) => ({ p: p.clone().applyMatrix4(GM), n }));
  for (const [from, to, n] of [['STEEL', 'IRON', 4200], ['POLY', 'IRON', 700], ['BRIGHT', 'IRON', 600], ['WOOD', 'TIMBER', 2000], ['BRASS', 'BRONZE', 1100], ['LEATHER', 'BOOT', 4500], ['CLOTH', 'SILK_RED', 3000]]) add(to, thin(weld(g2(from)), n, 0.2));
  return parts;
}

/* ------------------------------------------------ 저장 */
const chunks = [], poses = []; let base = 0; const push = (b) => { const o = base; chunks.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); base += b.byteLength; const pad = (4 - (base % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); base += pad; } return o; };
for (const kneel of [false, true]) {
  const parts = figure(kneel), groups = []; let total = 0;
  for (const [mat, ms] of Object.entries(parts)) { const nv = ms.reduce((a, m) => a + m.P.length / 3, 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), I = []; let o = 0; for (const m of ms) { P.set(m.P, o * 3); U.set(m.U, o * 2); for (let i = 0; i < m.P.length / 3; i++) for (let k = 0; k < 3; k++) N[(o + i) * 4 + k] = Math.round(m.N[i * 3 + k] * 127); for (const i of m.idx) I.push(i + o); o += m.P.length / 3; }
    groups.push({ mat, vertices: nv, triangles: I.length / 3, off: [push(P), push(N), push(U), push(Uint16Array.from(I))] }); if (nv > 65535) throw new Error('정점이 많다'); total += I.length / 3; }
  poses.push({ name: kneel ? 'kneel' : 'stand', triangles: total, groups }); console.log(kneel ? 'kneel' : 'stand', total, groups.map((g) => `${g.mat} ${g.triangles}`).join(', '));
}
writeFileSync(path.join(here, 'guard.bin'), Buffer.concat(chunks));
writeFileSync(path.join(here, 'guard.js'), `// _build.mjs 가 만든 파일. 직접 고치지 않는다\nexport default ${JSON.stringify({ bytes: base, poses })};\n`);
/** 비압축 TGA → 위에서 아래로 놓인 RGB(A) */
const tga = (f) => { const b = readFileSync(path.join(src, f)), w = b.readUInt16LE(12), h = b.readUInt16LE(14), c = b[16] / 8, o = Buffer.alloc(w * h * c), s = 18 + b[0], up = !(b[17] & 32); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = s + ((up ? h - 1 - y : y) * w + x) * c, j = (y * w + x) * c; o[j] = b[i + 2]; o[j + 1] = b[i + 1]; o[j + 2] = b[i]; if (c === 4) o[j + 3] = b[i + 3]; } return sharp(o, { raw: { width: w, height: h, channels: c } }); };
for (const [f, out, s, q] of [['m017_head_color.tga', 'face_c.webp', 1024, 88], ['m017_head_normal.tga', 'face_n.webp', 512, 88], ['m017_opacity_color.tga', 'hair_c.webp', 512, 85]]) { await tga(f).resize(s, s).webp({ quality: q, alphaQuality: 90 }).toFile(path.join(here, out)); console.log(out, readFileSync(path.join(here, out)).length); }
console.log('kB', Math.round(base / 1024));
