/**
 * src/look/gun/_build.mjs: 1인칭 카빈과 두 손을 만드는 스크립트 (look/trial1). 게임은 결과(carbine.bin)만 읽는다.
 *   node src/look/gun/_build.mjs
 *
 * 좌표: x 오른쪽, y 위, z 뒤 (앞 = -z), m. 원점은 기관부 중심. 조준선은 y = 0.108 (viewmodel.js POSE_ADS.y 의 반대 부호)이라
 * 완전 조준에서 가늠구멍과 가늠쇠가 화면 중앙에 온다.
 * 정점: 위치 f32×3, 법선 i8×4, uv f32×2, 자료 u8×4 (그늘, 모서리 마모, 보조색, 0).
 * 그늘은 전체를 BVH 에 넣고 정점마다 반구로 광선을 쏴서 굽는다 (외부 소재 없음, 난수 없음).
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { PhysicsWorld } from '../../physics/index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const parts = []; // { mat, pos: Float32Array(비색인 삼각형), wear, alt, nrm? }
const BORE = 0.044, SIGHT = 0.108;

/* ---------------------------------------------------------------- 기하 도구 */
function put(mat, geo, { wear = true, alt = 0, keepNormals = false, mirror = false } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = Float32Array.from(g.attributes.position.array);
  const nrm = keepNormals ? Float32Array.from(g.attributes.normal.array) : null;
  if (!keepNormals) orient(pos);
  parts.push({ mat, pos, nrm, wear, alt });
  if (mirror) {
    const p2 = pos.slice();
    for (let i = 0; i < p2.length; i += 9) { // x 반전 + 감김 뒤집기
      for (let k = 0; k < 3; k++) { p2[i + k * 3] = -pos[i + k * 3]; }
      for (let c = 0; c < 3; c++) { const t = p2[i + 3 + c]; p2[i + 3 + c] = p2[i + 6 + c]; p2[i + 6 + c] = t; }
    }
    parts.push({ mat, pos: p2, nrm: null, wear, alt });
  }
}
/** 부호 있는 부피가 음수면 뒤집는다 (닫힌 부품) */
function orient(p) {
  let v = 0;
  for (let i = 0; i < p.length; i += 9) {
    v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  if (v < 0) for (let i = 0; i < p.length; i += 9) for (let c = 0; c < 3; c++) { const t = p[i + 3 + c]; p[i + 3 + c] = p[i + 6 + c]; p[i + 6 + c] = t; }
}
/** 옆모습(z,y) 다각형을 x 로 두께 w 만큼 밀어낸다. b = 모서리 깎기 */
function side(pts, w, b = 0.0012, { x = 0, holes = [], seg = 2, curve = 6 } = {}) {
  const shape = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) shape.holes.push(h);
  const g = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0);
  return g;
}
/** 모서리 둥근 사각형 경로 */
function rrect(z0, y0, z1, y1, r, Cls = THREE.Shape) {
  const s = new Cls(); s.moveTo(z0 + r, y0); s.lineTo(z1 - r, y0); s.quadraticCurveTo(z1, y0, z1, y0 + r); s.lineTo(z1, y1 - r);
  s.quadraticCurveTo(z1, y1, z1 - r, y1); s.lineTo(z0 + r, y1); s.quadraticCurveTo(z0, y1, z0, y1 - r); s.lineTo(z0, y0 + r); s.quadraticCurveTo(z0, y0, z0 + r, y0);
  return s;
}
const box = (w, h, d, x, y, z, b = 0.001) => { const g = side(rrect(-d / 2, -h / 2, d / 2, h / 2, Math.min(b * 1.2, h / 3, d / 3)), w, b, { curve: 1 }); g.translate(x, y, z); return g; };
/** z 축 회전체. prof = [[z, r], ...] 닫힌 윤곽이면 속도 채운다 */
function turn(prof, y = BORE, seg = 20, x = 0) {
  const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return g;
}
/** x 축 원통(핀, 나사): 모서리 깎음 */
function pin(r, x0, x1, y, z, seg = 10) {
  const c = Math.min(r * 0.25, 0.0008), g = new THREE.LatheGeometry([[0, x0], [r - c, x0], [r, x0 + c], [r, x1 - c], [r - c, x1], [0, x1]].map(([a, b]) => new THREE.Vector2(a, b)), seg);
  g.rotateZ(-Math.PI / 2); g.translate(0, y, z); return g;
}
const rot = (g, rx = 0, ry = 0, rz = 0, c = V(0, 0, 0)) => { g.translate(-c.x, -c.y, -c.z); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(c.x, c.y, c.z); return g; };

/* ---------------------------------------------------------------- 카빈 */
// 윗몸통과 배출구
{
  const ej = rrect(-0.060, 0.033, -0.012, 0.053, 0.002, THREE.Path);
  const up = [[-0.116, 0.024], [-0.116, 0.060], [-0.110, 0.0635], [0.066, 0.0635], [0.075, 0.056], [0.075, 0.028], [0.070, 0.022], [-0.100, 0.020]];
  put('STEEL', side(up, 0.0225, 0.0015, { x: -0.0065 }));              // 왼쪽 절반
  put('STEEL', side(up, 0.0135, 0.0015, { x: 0.01175, holes: [ej] })); // 오른쪽: 배출구가 뚫려 있다
  put('BRIGHT', turn([[-0.064, 0], [-0.064, 0.0078], [-0.010, 0.0078], [-0.010, 0]], 0.043, 12, 0.0085), { wear: false }); // 노리쇠
  put('STEEL', rot(box(0.0016, 0.021, 0.050, 0.0205, 0.0245, -0.036, 0.0006), 0, 0, -0.55, V(0.019, 0.031, 0))); // 열린 덮개
  put('STEEL', side([[-0.008, 0.032], [-0.008, 0.054], [0.008, 0.050], [0.010, 0.036]], 0.007, 0.0015, { x: 0.0205 })); // 탄피 튕김쇠
  put('STEEL', rot(turn([[-0.010, 0], [-0.010, 0.0062], [0.007, 0.0062], [0.0085, 0.005], [0.0085, 0]], 0.047, 12, 0.021), 0, 0.35, 0, V(0.021, 0.047, 0.03)).translate(0, 0, 0.045)); // 전진 보조기
  put('STEEL', side([[0.060, 0.057], [0.060, 0.0635], [0.084, 0.0635], [0.086, 0.060], [0.084, 0.057]], 0.040, 0.0012)); // 장전 손잡이
  put('STEEL', box(0.010, 0.006, 0.016, -0.018, 0.0600, 0.078, 0.0012));
}
// 피카티니 레일 (기관부에서 덮개 끝까지 한 줄)
{
  const z0 = -0.352, n = 42, p = 0.0100, pts = [[z0, 0.0625]];
  for (let i = 0; i < n; i++) { const a = z0 + i * p; pts.push([a, 0.0725], [a + 0.0050, 0.0725], [a + 0.0050, 0.0690], [a + p, 0.0690]); }
  pts.push([z0 + n * p, 0.0625]);
  const clean = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1e-6);
  put('STEEL', side(clean, 0.0208, 0.0007, { seg: 1 }));
}
// 아랫몸통, 탄창집, 방아쇠울
{
  const loop = new THREE.Path(); loop.moveTo(-0.0125, -0.0145); loop.lineTo(0.028, -0.0145); loop.lineTo(0.033, -0.024); loop.quadraticCurveTo(0.028, -0.0375, 0.018, -0.0375); loop.lineTo(-0.006, -0.0375); loop.quadraticCurveTo(-0.0125, -0.036, -0.0125, -0.030); loop.closePath();
  const low = new THREE.Shape(); low.moveTo(-0.094, 0.0205); low.lineTo(0.068, 0.0215); low.lineTo(0.074, 0.012); low.lineTo(0.070, -0.006); low.lineTo(0.044, -0.014); low.lineTo(0.0385, -0.028);
  low.quadraticCurveTo(0.033, -0.0415, 0.019, -0.0415); low.lineTo(-0.008, -0.0415); low.quadraticCurveTo(-0.0165, -0.0405, -0.0165, -0.034); low.lineTo(-0.0165, -0.030); low.lineTo(-0.086, -0.030); low.lineTo(-0.0915, -0.018); low.closePath();
  put('STEEL', side(low, 0.0235, 0.0014, { holes: [loop] }));
  put('STEEL', side([[-0.0885, 0.016], [-0.0175, 0.016], [-0.0205, -0.0285], [-0.0835, -0.0285]], 0.0300, 0.0025)); // 탄창집 볼록부
  put('STEEL', side([[-0.0860, -0.026], [-0.0190, -0.026], [-0.0180, -0.0335], [-0.0870, -0.0335]], 0.0325, 0.0018)); // 탄창집 입술
  put('BRIGHT', rot(side([[0.0040, -0.012], [0.0090, -0.012], [0.0075, -0.024], [0.0035, -0.0335], [0.0010, -0.0330], [0.0040, -0.0230]], 0.0062, 0.0012), 0, 0, 0)); // 방아쇠
  for (const [y, z] of [[0.0135, 0.0615], [0.0135, -0.0855], [0.0030, 0.0080], [0.0055, 0.0275]]) put('BRIGHT', pin(0.0031, -0.0128, 0.0128, y, z), { wear: false });
  // 조정간 (왼쪽), 노리쇠 멈치, 탄창 멈치
  put('BRIGHT', pin(0.0052, -0.0150, -0.0110, 0.0035, 0.0430, 14));
  put('STEEL', rot(box(0.0030, 0.0052, 0.0200, -0.0152, 0.0035, 0.0345, 0.0009), 0.30, 0, 0, V(0, 0.0035, 0.0430)));
  put('STEEL', side([[-0.0110, 0.0185], [0.0010, 0.0185], [0.0010, 0.0100], [-0.0030, 0.0010], [-0.0085, 0.0010], [-0.0110, 0.0100]], 0.0040, 0.0010, { x: -0.0135 }));
  put('BRIGHT', pin(0.0044, 0.0120, 0.0168, 0.0005, -0.0085, 12));
  put('STEEL', box(0.0030, 0.0110, 0.0150, 0.0135, 0.0010, -0.0085, 0.0010));
}
// 탄창: 앞으로 굽은 30발. 옆면 홈 3줄
{
  const arc = (r, a) => [-0.4325 + r * Math.cos(a) - 0.0, -0.0290 - r * Math.sin(a)];
  const R0 = 0.3480, R1 = 0.4110, A = 0.315, N = 10, outer = [], inner = [];
  for (let i = 0; i <= N; i++) { const a = (A * i) / N; inner.push(arc(R0, a)); outer.push(arc(R1, a)); }
  put('POLY', side([...inner, ...outer.reverse()], 0.0225, 0.0030));
  for (const f of [0.22, 0.5, 0.78]) { // 볼록 갈비
    const a0 = [], a1 = [], r = R0 + (R1 - R0) * f;
    for (let i = 1; i <= N - 1; i++) { const a = (A * i) / N; a0.push(arc(r - 0.0042, a)); a1.push(arc(r + 0.0042, a)); }
    put('POLY', side([...a0, ...a1.reverse()], 0.0245, 0.0012, { seg: 1 }));
  }
  const b = arc((R0 + R1) / 2, A + 0.012); put('POLY', rot(box(0.0280, 0.0090, 0.0730, 0, b[1], b[0], 0.0022), A, 0, 0, V(0, b[1], b[0])));
  put('BRASS', turn([[-0.075, 0], [-0.071, 0.0030], [-0.058, 0.0047], [-0.030, 0.0048], [-0.030, 0]], -0.0215, 10), { wear: false });
}
// 총열덮개: 옻칠한 나무 여덟 면. 옆 다섯 면에 환기 구멍, 앞뒤는 놋쇠 띠
{
  const z0 = -0.350, z1 = -0.124, cy = 0.0425, ap = 0.0232, W = 2 * ap * Math.tan(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4; // 0 = 오른쪽 면
    if (k === 2) continue;       // 윗면은 레일
    const holes = [];
    if (k !== 1 && k !== 3) for (let i = 0; i < 5; i++) { const c = z0 + 0.034 + i * 0.0395; holes.push(rrect(c - 0.0135, -0.0034, c + 0.0135, 0.0034, 0.0032, THREE.Path)); }
    const g = side(rrect(z0, -W / 2, z1, W / 2, 0.0006), 0.0042, 0.0010, { holes, seg: 1, curve: 2 });
    g.translate(ap, 0, 0); g.rotateZ(a); g.translate(0, cy, 0); put('WOOD', g);
  }
  for (const [a, b] of [[z0 - 0.004, z0 + 0.008], [z1 - 0.006, z1 + 0.007]]) {
    const r = (ap + 0.0032) / Math.cos(Math.PI / 8), ri = r - 0.006, c = 0.0010;
    const g = new THREE.LatheGeometry([[ri, a], [r - c, a], [r, a + c], [r, b - c], [r - c, b], [ri, b], [ri, a]].map(([q, z]) => new THREE.Vector2(q, z)), 8, Math.PI / 8);
    g.rotateX(Math.PI / 2); g.translate(0, cy, 0); put('BRASS', g);
  }
  // 덮개 속 총열과 가스관
  put('STEEL', turn([[-0.120, 0], [-0.120, 0.0115], [-0.200, 0.0115], [-0.205, 0.0092], [-0.405, 0.0092], [-0.405, 0]], BORE, 14), { wear: false });
  put('BRIGHT', turn([[-0.120, 0], [-0.120, 0.0030], [-0.330, 0.0030], [-0.330, 0]], 0.0585, 8), { wear: false });
}
// 총열 앞, 가스 뭉치, 소염기
{
  put('STEEL', turn([[-0.352, 0.0060], [-0.352, 0.0140], [-0.356, 0.0150], [-0.374, 0.0150], [-0.378, 0.0140], [-0.378, 0.0080]], BORE, 20));
  put('STEEL', turn([[-0.376, 0.0082], [-0.440, 0.0082], [-0.442, 0.0100], [-0.447, 0.0106], [-0.449, 0.0100], [-0.450, 0.0040]], BORE, 20));
  const y = BORE, R = 0.0112, r = 0.0066;
  put('STEEL', turn([[-0.449, r], [-0.449, R - 0.001], [-0.4505, R], [-0.463, R], [-0.4645, R - 0.001], [-0.4645, r]], y, 20));
  for (let k = 0; k < 6; k++) { // 갈래 여섯
    const s = new THREE.Shape(), a0 = -0.33, a1 = 0.33; s.absarc(0, 0, R, a0, a1, false); s.absarc(0, 0, r, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.031, bevelEnabled: true, bevelThickness: 0.0007, bevelSize: 0.0007, bevelOffset: -0.0007, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -0.4945); g.rotateZ((k * Math.PI) / 3 + Math.PI / 6); g.translate(0, y, 0); put('STEEL', g);
  }
  put('STEEL', turn([[-0.494, r], [-0.494, R - 0.001], [-0.4955, R], [-0.5005, R], [-0.502, R - 0.0012], [-0.502, r]], y, 20));
}
// 접어 둔 가늠쇠
{
  const z = -0.336;
  put('STEEL', box(0.0245, 0.0075, 0.0300, 0, 0.0752, z, 0.0012));
  put('STEEL', box(0.0130, 0.0050, 0.0240, 0, 0.0805, z + 0.001, 0.0010));
  put('BRIGHT', pin(0.0026, -0.0140, 0.0140, 0.0768, z - 0.0105, 10), { wear: false });
}
// 팔각 조준경: 팔각 창틀 모양 옻칠 몸통에 놋쇠 테. 유리와 점은 gun.js 가 붙인다 (GLASS)
{
  const oct = (z0, z1, ro, ri, mat, c = 0.0012) => {
    const k = 1 / Math.cos(Math.PI / 8), g = new THREE.LatheGeometry([[ri, z0 + c], [ri + c, z0], [ro - c, z0], [ro, z0 + c], [ro, z1 - c], [ro - c, z1], [ri + c, z1], [ri, z1 - c], [ri, z0 + c]].map(([r, z]) => new THREE.Vector2(r * k, z)), 8, Math.PI / 8);
    g.rotateX(Math.PI / 2); g.translate(0, SIGHT, 0); put(mat, g);
  };
  oct(-0.0560, 0.0060, 0.0232, 0.0198, 'WOOD');
  oct(0.0040, 0.0105, 0.0246, 0.0192, 'BRASS');
  oct(-0.0620, -0.0540, 0.0246, 0.0192, 'BRASS');
  oct(-0.0300, -0.0235, 0.0240, 0.0200, 'STEEL', 0.0008);
  // 받침: 레일을 무는 집게와 조임 나사
  put('STEEL', side([[-0.0520, 0.0800], [0.0020, 0.0800], [-0.0020, 0.0870], [-0.0480, 0.0870]], 0.0200, 0.0014));
  put('STEEL', side([[-0.0560, 0.0660], [0.0060, 0.0660], [0.0060, 0.0790], [0.0030, 0.0815], [-0.0530, 0.0815], [-0.0560, 0.0790]], 0.0300, 0.0018));
  for (const z of [-0.0420, -0.0080]) { put('BRASS', pin(0.0052, 0.0140, 0.0205, 0.0728, z, 12)); put('BRIGHT', box(0.0016, 0.0014, 0.0074, 0.0208, 0.0728, z, 0.0003), { wear: false }); }
  // 옆 손잡이(밝기 다이얼)와 전지 뚜껑
  put('BRASS', pin(0.0078, 0.0225, 0.0315, SIGHT - 0.0010, -0.0400, 14));
  put('STEEL', pin(0.0062, -0.0300, -0.0225, SIGHT - 0.0010, -0.0400, 14));
}
// 손잡이와 개머리
{
  const gr = new THREE.Shape(); gr.moveTo(0.0330, -0.0100); gr.lineTo(0.0700, -0.0060); gr.quadraticCurveTo(0.0760, -0.0180, 0.0790, -0.0300); gr.lineTo(0.1040, -0.0960); gr.quadraticCurveTo(0.1030, -0.1040, 0.0960, -0.1060); gr.lineTo(0.0680, -0.1060); gr.quadraticCurveTo(0.0610, -0.1040, 0.0590, -0.0940); gr.lineTo(0.0420, -0.0380); gr.closePath();
  put('WOOD', side(gr, 0.0275, 0.0075, { seg: 3, curve: 4 }));
  put('BRASS', turn([[0.071, 0], [0.071, 0.0185], [0.0725, 0.0195], [0.0800, 0.0195], [0.0815, 0.0185], [0.0815, 0]], 0.0400, 18));
  put('STEEL', turn([[0.080, 0], [0.080, 0.0140], [0.0890, 0.0140], [0.0905, 0.0125], [0.0905, 0]], 0.0400, 16));
  for (const sx of [-1, 1]) put('STEEL', turn([[0.040, 0], [0.040, 0.0042], [0.355, 0.0042], [0.355, 0]], 0.0180, 8, sx * 0.0195), { wear: false });
  put('STEEL', side([[0.350, 0.0560], [0.363, 0.0540], [0.365, -0.0480], [0.354, -0.0520], [0.351, -0.0400], [0.348, 0.0100]], 0.0400, 0.0030));
}
// 왼쪽 몸통의 놋쇠 구름 장식
{
  const s = new THREE.Shape(); const c = [[0, 0, 0.0055], [0.0085, 0.0018, 0.0042], [0.0155, 0.0005, 0.0030], [-0.0085, 0.0010, 0.0040]];
  s.moveTo(-0.020, -0.0022); s.quadraticCurveTo(-0.0165, -0.0035, -0.0125, -0.0012); s.absarc(c[3][0], c[3][1], c[3][2], Math.PI, 0.5, true); s.absarc(c[0][0], c[0][1] + 0.0010, c[0][2], 2.6, 0.55, true); s.absarc(c[1][0], c[1][1], c[1][2], 2.3, 0.4, true); s.absarc(c[2][0], c[2][1], c[2][2], 2.0, -0.6, true); s.quadraticCurveTo(0.012, -0.0052, 0.004, -0.0040); s.quadraticCurveTo(-0.008, -0.0060, -0.020, -0.0022);
  const g = side(s, 0.0012, 0.0004, { seg: 1, curve: 5 }); g.translate(-0.01775, 0.0425, -0.040); put('BRASS', g);
}

/* ---------------------------------------------------------------- 손: 거리장 + 표면망 */
const cone = (a, b, ra, rb) => { // 양 끝 반지름이 다른 캡슐
  const ba = b.clone().sub(a), l2 = ba.lengthSq();
  return (p) => { const x = p.x - a.x, y = p.y - a.y, z = p.z - a.z; const h = Math.min(1, Math.max(0, (x * ba.x + y * ba.y + z * ba.z) / l2)); return Math.hypot(x - ba.x * h, y - ba.y * h, z - ba.z * h) - (ra + (rb - ra) * h); };
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const chain = (pts, rs, k = 0.004) => { const cs = []; for (let i = 0; i < pts.length - 1; i++) cs.push(cone(pts[i], pts[i + 1], rs[i], rs[i + 1])); return (p) => cs.reduce((d, f) => (d === null ? f(p) : smin(d, f(p), k)), null); };
/** 손 = 손바닥 묶음(부드럽게) + 손가락(사이 골이 남게 좁게 섞는다) */
function handField(palm, fingers) {
  return (p) => {
    let d = palm[0](p); for (let i = 1; i < palm.length; i++) d = smin(d, palm[i](p), 0.016);
    let f = 1; for (const g of fingers) f = smin(f, g(p), 0.0022);
    return smin(d, f, 0.009);
  };
}
/** 표면망(surface nets): 격자 칸마다 정점 하나, 법선은 거리장 기울기 */
function mesh(field, lo, hi, s) {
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
function grad(f, v) { const e = 0.0004; _g.set(f(_q.set(v.x + e, v.y, v.z)) - f(_q.set(v.x - e, v.y, v.z)), f(_q.set(v.x, v.y + e, v.z)) - f(_q.set(v.x, v.y - e, v.z)), f(_q.set(v.x, v.y, v.z + e)) - f(_q.set(v.x, v.y, v.z - e))); return _g.clone().normalize(); }
/** 소매: 축을 따라 두른 관. 주름은 사인 여러 겹 */
function sleeve(a, b, r0, r1, { folds = 0.004, n = 22, m = 26, seed = 1, flat = 1, lip = true, quilt = 0 } = {}) {
  const ax = b.clone().sub(a).normalize(), u = V(0, 1, 0).cross(ax).normalize(), v = ax.clone().cross(u), L = a.distanceTo(b), P = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, row = [];
    for (let j = 0; j < m; j++) {
      const th = (j / m) * Math.PI * 2;
      const w = Math.sin(t * 19 + 2.2 * Math.sin(th + seed) + seed * 2.1) * 0.55 + Math.sin(t * 34 + 1.7 * Math.sin(th * 2 + seed * 1.3)) * 0.30 + Math.sin(th * 3 + t * 7 + seed) * 0.35;
      let r = r0 + (r1 - r0) * t + folds * w * (0.35 + 0.65 * t); if (quilt) r += quilt * (j % 2 ? 1 : -1) * (0.75 + 0.25 * Math.sin(t * 46 + j)); if (lip && i === 0) r *= 0.90;
      row.push(a.clone().addScaledVector(ax, L * t).addScaledVector(u, Math.cos(th) * r * flat).addScaledVector(v, Math.sin(th) * r));
    }
    P.push(row);
  }
  const pos = [], tri = (...q) => q.forEach((p) => pos.push(p.x, p.y, p.z));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; tri(P[i][j], P[i + 1][j], P[i + 1][k]); tri(P[i][j], P[i + 1][k], P[i][k]); }
  for (let j = 0; j < m; j++) tri(a, P[0][j], P[0][(j + 1) % m]), tri(b, P[n][(j + 1) % m], P[n][j]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
function arm(W, E, seed) {
  const d = E.clone().sub(W).normalize(), at = (t) => W.clone().addScaledVector(d, t), L = W.distanceTo(E);
  put('CLOTH', sleeve(at(0.012), at(0.115), 0.0320, 0.0400, { folds: 0.0012, n: 14, m: 44, seed, flat: 0.92, quilt: 0.00075 }), { wear: false, alt: 1 }); // 누비 토시: 세로 골
  for (const t of [0.018, 0.106]) put('CLOTH', sleeve(at(t), at(t + 0.005), 0.0345 + t * 0.078, 0.0347 + t * 0.080, { folds: 0, n: 2, m: 22, seed, flat: 0.92 }), { wear: false, alt: 0.5 }); // 토시 끈
  put('CLOTH', sleeve(at(0.108), at(L), 0.0440, 0.0700, { folds: 0.0070, n: seed < 2 ? 24 : 12, m: 24, seed }), { wear: false }); // 무명 소매
}
// 왼손: 덮개를 아래에서 받친다. 각도 0 = 오른쪽, -90 = 아래
{
  const cy = 0.0425, R = 0.0268, D = Math.PI / 180, on = (deg, o, z) => V((R + o) * Math.cos(deg * D), cy + (R + o) * Math.sin(deg * D), z);
  const Zs = [-0.268, -0.2475, -0.2275, -0.2085], W = V(-0.0600, -0.0370, -0.1650);
  const len = [1, 1.06, 1.0, 0.86], fingers = Zs.map((z, i) => chain([on(-112, 0.0150, z + 0.004), on(-112 + 66 * len[i], 0.0110, z - 0.004), on(-112 + 113 * len[i], 0.0082, z - 0.009), on(-112 + 146 * len[i], 0.0070, z - 0.012)], [0.0108, 0.0098, 0.0088, 0.0078].map((r) => r * (i === 3 ? 0.88 : 1)), 0.003));
  fingers.push(chain([V(-0.0520, -0.0100, -0.1900), V(-0.0385, 0.0240, -0.2230), V(-0.0362, 0.0430, -0.2520), V(-0.0325, 0.0535, -0.2790)], [0.0150, 0.0118, 0.0102, 0.0086], 0.005));
  const palm = Zs.map((z, i) => cone(W.clone().add(V(0.004 * i, -0.003 * i, 0.006 * i)), on(-112, 0.0150, z + 0.004), 0.0185, 0.0122)); palm.push(cone(W, V(-0.0480, -0.0060, -0.1960), 0.0200, 0.0165), cone(W, W.clone().add(V(-0.022, -0.030, 0.040)), 0.0215, 0.0235));
  put('LEATHER', mesh(handField(palm, fingers), V(-0.115, -0.105, -0.305), V(0.052, 0.082, -0.108), 0.0064), { keepNormals: true, wear: false });
  arm(W.clone().add(V(-0.012, -0.016, 0.022)), V(-0.215, -0.290, 0.150), 1.3);
}
// 오른손: 손잡이를 감아쥐고 집게손가락은 방아쇠울 위에 편다. 각도 0 = 오른쪽, 90 = 앞
{
  const G0 = V(0, -0.012, 0.0560), g = V(0, -0.935, 0.355).normalize(), f = V(0, -g.z, g.y).normalize(), D = Math.PI / 180;
  if (f.z > 0) f.negate();
  const on = (deg, o, a) => G0.clone().addScaledVector(g, a).add(V((0.0138 + o) * Math.cos(deg * D), 0, 0)).addScaledVector(f, (0.0200 + o) * Math.sin(deg * D));
  const W = V(0.0330, -0.0720, 0.1480), As = [0.0330, 0.0535, 0.0730];
  const fingers = As.map((a, i) => chain([on(-28, 0.0165, a - 0.004), on(58, 0.0125, a), on(118, 0.0088, a + 0.001), on(166, 0.0078, a + 0.001)], [0.0112, 0.0100, 0.0090, 0.0080].map((r) => r * (i === 2 ? 0.88 : 1)), 0.003));
  fingers.push(chain([V(0.0310, -0.0180, 0.0700), V(0.0268, -0.0060, 0.0260), V(0.0250, -0.0025, -0.0010), V(0.0235, -0.0010, -0.0230)], [0.0112, 0.0098, 0.0087, 0.0078], 0.003));
  fingers.push(chain([V(0.0130, -0.0260, 0.1020), V(-0.0170, -0.0085, 0.0800), V(-0.0240, -0.0060, 0.0510), V(-0.0230, -0.0060, 0.0270)], [0.0150, 0.0120, 0.0100, 0.0085], 0.005));
  const palm = [cone(W, V(0.0310, -0.0180, 0.0700), 0.0190, 0.0125), ...As.map((a) => cone(W, on(-28, 0.0165, a - 0.004), 0.0190, 0.0125)), cone(W, V(0.0080, -0.0300, 0.1040), 0.0200, 0.0165), cone(W, W.clone().add(V(0.018, -0.030, 0.045)), 0.0215, 0.0235)];
  put('LEATHER', mesh(handField(palm, fingers), V(-0.045, -0.135, -0.042), V(0.085, 0.022, 0.205), 0.0066), { keepNormals: true, wear: false });
  arm(W.clone().add(V(0.010, -0.017, 0.026)), V(0.150, -0.290, 0.440), 4.1);
}

/* ---------------------------------------------------------------- 법선(면적 가중), 마모, uv, 그늘 */
const UV = { STEEL: 0.22, BRIGHT: 0.16, POLY: 0.16, WOOD: 0.34, BRASS: 0.20, LEATHER: 0.16, CLOTH: 0.14 };
const world = new PhysicsWorld();
let tris = 0; const perMat = {};
for (const p of parts) {
  const n = p.pos.length / 9; tris += n; perMat[p.mat] = (perMat[p.mat] ?? 0) + n;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setIndex([...Array(p.pos.length / 3).keys()]);
  const m = new THREE.Mesh(g); m.updateMatrixWorld(true); world.addStaticMesh(m, 'GRANITE', world.layers.STATIC);
  const fn = [], area = [], at = new Map(), key = (i) => `${Math.round(p.pos[i] * 2e5)},${Math.round(p.pos[i + 1] * 2e5)},${Math.round(p.pos[i + 2] * 2e5)}`;
  const A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0);
  for (let t = 0; t < n; t++) {
    const i = t * 9; A.fromArray(p.pos, i); B.fromArray(p.pos, i + 3).sub(A); C.fromArray(p.pos, i + 6).sub(A); const c = B.cross(C), l = c.length();
    area.push(l / 2); fn.push(l > 1e-14 ? c.clone().divideScalar(l) : V(0, 0, 0));
    for (let k = 0; k < 3; k++) { const q = key(i + k * 3); if (!at.has(q)) at.set(q, []); at.get(q).push(t); }
  }
  const smooth = p.mat === 'CLOTH' ? 0.2 : Math.cos(50 * Math.PI / 180);
  p.fn = fn; p.wearV = new Float32Array(n * 3); const own = !p.nrm; if (own) p.nrm = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const i = t * 9 + k * 3; if (!own) continue; const s = V(0, 0, 0); let sharp = 1; const P = A.fromArray(p.pos, i).clone();
    for (const q of at.get(key(i))) {
      if (area[q] === 0) continue; const d = fn[q].dot(fn[t]);
      if (d > smooth) s.addScaledVector(fn[q], area[q]);
      const cq = V(0, 0, 0); for (let r = 0; r < 3; r++) cq.add(C.fromArray(p.pos, q * 9 + r * 3)); cq.divideScalar(3).sub(P);
      if (cq.dot(fn[t]) < -1e-7 && area[t] < 3 * area[q]) sharp = Math.min(sharp, d); // 볼록한 이웃만. 넓은 면 쪽에는 마모를 주지 않는다(깎인 모서리만 닳는다)
    }
    if (s.lengthSq() < 1e-24) s.copy(fn[t]); s.normalize(); s.toArray(p.nrm, i);
    if (p.wear) p.wearV[t * 3 + k] = Math.min(1, Math.max(0, (Math.acos(Math.max(-1, Math.min(1, sharp))) * 180 / Math.PI - 26) / 16));
  }
}
world.build();
const RAYS = []; { const N = 96; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, a = i * 2.399963229728653, r = Math.sqrt(u); RAYS.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); } }
const REACH = 0.055, cache = new Map(); let hits = 0;
function shade(x, y, z, nx, ny, nz) {
  const k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)},${Math.round(nx * 8)},${Math.round(ny * 8)},${Math.round(nz * 8)}`; const c = cache.get(k); if (c !== undefined) return c;
  const n = V(nx, ny, nz), t = Math.abs(ny) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), b = n.clone().cross(t); let open = 0;
  const ox = x + nx * 0.0007, oy = y + ny * 0.0007, oz = z + nz * 0.0007;
  for (const [a, e, h] of RAYS) {
    const hit = world.raycast(ox, oy, oz, t.x * a + b.x * e + n.x * h, t.y * a + b.y * e + n.y * h, t.z * a + b.z * e + n.z * h, REACH); hits++;
    open += hit ? Math.min(1, (hit.t ?? hit.dist ?? hit.distance ?? 0) / REACH) ** 1.5 : 1;
  }
  const v = open / RAYS.length; cache.set(k, v); return v;
}
const t0 = performance.now(), order = ['STEEL', 'BRIGHT', 'POLY', 'WOOD', 'BRASS', 'LEATHER', 'CLOTH'], groups = [], chunks = []; let base = 0;
for (const mat of order) {
  let buried = 0; const vmap = new Map(), P = [], N = [], T = [], D = [], idx = []; const s = 1 / UV[mat];
  for (const p of parts) if (p.mat === mat) for (let t = 0; t < p.pos.length / 9; t++) {
    { let open = 0; for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3; open = Math.max(open, shade(...p.pos.subarray(i, i + 3), ...p.nrm.subarray(i, i + 3))); } if (open < 0.03) { buried++; continue; } }
    const f = p.fn[t], ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z);
    for (let k = 0; k < 3; k++) {
      const i = t * 9 + k * 3, [x, y, z] = p.pos.subarray(i, i + 3), [nx, ny, nz] = p.nrm.subarray(i, i + 3);
      const uv = ax >= ay && ax >= az ? [y * s, z * s] : ay >= az ? [x * s, z * s] : [x * s, y * s];
      const ao = Math.round(shade(x, y, z, nx, ny, nz) * 255), we = Math.round(p.wearV[t * 3 + k] * 255), key = [x.toFixed(5), y.toFixed(5), z.toFixed(5), Math.round(nx * 100), Math.round(ny * 100), Math.round(nz * 100), uv[0].toFixed(3), uv[1].toFixed(3), we, p.alt].join();
      let v = vmap.get(key); if (v === undefined) { v = P.length / 3; vmap.set(key, v); P.push(x, y, z); N.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127), 0); T.push(...uv); D.push(ao, we, Math.round(p.alt * 255), 0); }
      idx.push(v);
    }
  }
  const nv = P.length / 3, bufs = [Float32Array.from(P), Int8Array.from(N), Float32Array.from(T), Uint8Array.from(D), nv > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)];
  const off = bufs.map((b) => { const o = base; chunks.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); base += b.byteLength; const pad = (4 - (base % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); base += pad; } return o; });
  groups.push({ mat, vertices: nv, triangles: idx.length / 3, off }); perMat[mat] = idx.length / 3; tris -= buried;
}
writeFileSync(new URL('./carbine.bin', import.meta.url), Buffer.concat(chunks));
const hand = (perMat.LEATHER ?? 0) + (perMat.CLOTH ?? 0);
writeFileSync(new URL('./carbine.js', import.meta.url), `// _build.mjs 가 만든 파일. 직접 고치지 않는다\nexport default ${JSON.stringify({ triangles: tris, gunTriangles: tris - hand, armTriangles: hand, bytes: base, groups }, null, 1)};\n`);
console.log({ tris, gun: tris - hand, arms: hand, perMat, kB: Math.round(base / 1024), aoRays: hits, aoMs: Math.round(performance.now() - t0) });
