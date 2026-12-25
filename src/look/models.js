/**
 * src/look/models.js: 무료 3D 모델(models/*.glb, Poly Haven CC0)을 마당에 놓는다 (look/trial1). 눈에만 보이고 충돌체가 없다.
 *
 * 자리는 [모델, 변형 번호('*' = 전부 한 몸), x, y, z, 방향(라디안), 배율, 기울기x, 기울기z] 한 줄이 하나다.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import manifest from './models/manifest.js';

const TAU = Math.PI * 2;
export const PLACES = [
  // 장작 패는 자리 (서쪽 소나무 앞)
  ...[['stump', 0, 0, -0.05, 0, 0.6, 0.62], ['axe', 0, 0.05, 0.56, -0.05, 0.9, 1.0, 0, 2.75], ['branches', 0, 1.1, 0.05, 0.5, 0.4, 1.0], ['branches', 1, 0.8, 0.06, 1.1, 1.3, 1.1], ['branches', 2, -0.8, 0.05, 1.2, 2.2, 1.0], ['branches', 1, 1.3, 0.14, 0.8, 2.0, 0.9], ['branches', 0, -1.0, 0.06, -1.0, 5.1, 1.0], ['log', 0, -2.2, 0.12, 1.4, 0.5, 0.5]].map(([n, v, x, y, z, ...r]) => [n, v, x - 9.0, y, z + 1.6, ...r]),
  // 볏섬 곁의 바구니와 물통
  ['basket', '*', 10.2, 0, 0.3, 0.6, 2.2], ['tub', '*', 14.6, 0, -2.4, 0.3, 1.2], ['bucket', '*', 9.0, 0, -0.4, 0.3, 1.25],
  // 달구지와 거마창 둘레
  ['basket', '*', -6.4, 0, -4.9, 2.2, 2.0], ['bucket', '*', -9.6, 0, -2.4, 1.1, 1.2],
  // 석등과 장독대 둘레의 옹기, 놋대야
  ['crock', 0, -13.3, 0, -12.9, 0.4, 0.9], ['crock', 0, -13.0, 0, -13.8, 2.0, 1.15], ['crock', 0, 14.1, 0, -12.7, 1.0, 1.1], ['crock', 0, 14.3, 0, -14.3, 4.0, 0.95], ['basin', 0, -12.4, 0, -12.9, 0, 1.5], ['tub', '*', 13.2, 0, -13.8, 0.8, 1.3],
  // 동헌 섬돌 양옆, 앞쪽(카메라 곁)
  ['basket', '*', 6.6, 0, -17.0, 0.4, 2.0], ['crock', 0, 7.6, 0, -17.2, 0.2, 1.1], ['tub', '*', -6.8, 0, -17.1, 0.2, 1.3], ['basket', '*', 4.1, 0, 4.4, 1.9, 1.9], ['bucket', '*', 5.2, 0, 3.7, 2.7, 1.2], ['crock', 0, -3.0, 0, 8.0, 0.2, 1.1],
  // 소나무 밑 이끼 낀 돌, 고사리, 관목
  ...[[-16.5, -21.5, 1], [15.8, -20.5, 2], [-14.6, 1.8, 3]].flatMap(([x, z, s], k) => Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + s, d = 1.1 + (i % 3) * 0.55; return i < 4 ? ['mossrock', (i + k) % 6, x + d * Math.cos(a), -0.08, z + d * Math.sin(a), a * 3, 0.24 + 0.09 * (i % 3)] : i < 7 ? ['fern', i % 3, x + d * Math.cos(a), 0, z + d * Math.sin(a), a, 0.85] : ['shrub', 0, x + d * 1.1 * Math.cos(a), 0, z + d * 1.1 * Math.sin(a), a, 1.0]; })),
  ['boulder', 0, 19.6, -0.25, -17.2, 0.7, 0.62], ['boulder', 0, -20.4, -0.3, -16.4, 3.1, 0.7], ['mossrock', 2, 18.4, -0.1, -16.6, 1, 0.42], ['mossrock', 4, -19.2, -0.1, -15.6, 2, 0.4],
  // 담장 골목: 장독 곁의 바구니, 물통, 자배기, 담 밑의 이끼 돌과 풀
  ['tub', '*', -42.0, 0, 16.6, 0.4, 1.3], ['bucket', '*', -40.35, 0, 14.2, 2.2, 1.2], ['basket', '*', -40.3, 0, 19.7, 0.8, 1.9], ['basket', '*', -42.3, 0, 18.4, 2.6, 2.0], ['crock', 0, -40.2, 0, 11.3, 1.0, 1.0], ['crock', 0, -40.4, 0, 11.8, 2.0, 0.75], ['basin', 0, -42.35, 0, 13.35, 0, 1.4], ['branches', 0, -40.2, 0.05, 10.2, 1.9, 0.9],
  ['mossrock', 1, -43.2, -0.06, 21.3, 0.4, 0.42], ['mossrock', 3, -42.7, -0.05, 22.0, 2.4, 0.30], ['mossrock', 5, -43.2, -0.05, 7.3, 1.4, 0.34], ['fern', 0, -43.1, 0, 20.6, 0.5, 1.1], ['fern', 1, -43.2, 0, 16.8, 2.5, 0.9], ['fern', 0, -43.1, 0, 10.4, 1.5, 0.9],
  ...Array.from({ length: 26 }, (_, i) => ['weed', i % 4, i % 3 ? -43.45 + (i % 5) * 0.06 : -40.05 + (i % 4) * 0.05, 0, 6.6 + i * 0.63, i * 2.3, 1.2 + (i % 3) * 0.35]),
  // 담장과 기단 밑의 풀: 담 네 면, 동헌 기단 앞
  ...Array.from({ length: 84 }, (_, i) => { const u = -42 + ((i * 37) % 84) + (i % 5) * 0.17, side = i % 4, off = 43.0 + (i % 7) * 0.09, m = i % 6 === 0 ? 'bush' : i % 6 === 3 ? 'shrub' : 'weed'; const p = side === 0 ? [u, -off] : side === 1 ? [-off, u] : side === 2 ? [off, u] : [u, off]; return side === 2 && Math.abs(u) < 5 ? null : side === 3 && Math.abs(u) < 5 ? null : [m, i % (m === 'weed' ? 4 : m === 'bush' ? 3 : 1), p[0], 0, p[1], i * 1.7, m === 'weed' ? 1.7 : 1.25]; }).filter(Boolean),
  ...Array.from({ length: 16 }, (_, i) => ['weed', i % 4, (i % 2 ? -1 : 1) * (3.2 + (i >> 1) * 0.95), 0, -17.85 + (i % 3) * 0.08, i * 2.1, 1.5]),
];

export async function loadModels() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(Object.keys(manifest).map(async (n) => {
    const g = await L.loadAsync(new URL(`./models/${n}.glb`, import.meta.url).href); g.scene.updateMatrixWorld(true);
    const parts = []; g.scene.traverse((o) => { if (o.isMesh) parts.push({ geo: plain(o.geometry, o.matrixWorld), mat: o.material, name: o.name }); });
    out[n] = parts;
  }));
  return out;
}
/** 솔가지 카드 (models/_pine.mjs): 색+투명, 법선. 네 칸 */
export const loadPineCards = () => Promise.all(['pine_a', 'pine_n'].map(async (n, i) => {
  const img = new Image(); img.src = new URL(`./models/${n}.webp`, import.meta.url).href; await img.decode();
  const t = new THREE.Texture(img); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}));
/** 양자화된 정점을 풀고 노드 변환을 먹인다 (배율이 축마다 달라도 법선이 맞게) */
function plain(geo, m) {
  const g = new THREE.BufferGeometry(), n = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
  for (const k of ['position', 'normal', 'uv']) { const a = geo.attributes[k]; if (!a) continue; const s = a.itemSize, f = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) { if (s === 3) { v.fromBufferAttribute(a, i); if (k === 'position') v.applyMatrix4(m); else v.applyMatrix3(n).normalize(); f[i * 3] = v.x; f[i * 3 + 1] = v.y; f[i * 3 + 2] = v.z; } else { f[i * 2] = a.getX(i); f[i * 2 + 1] = a.getY(i); } } g.setAttribute(k, new THREE.BufferAttribute(f, s)); }
  g.setIndex(geo.index); return g;
}

const LEAF = new Set(['shrub', 'bush', 'weed', 'fern']), SMALL = new Set(['weed', 'fern']);
export function placeModels(models, places = PLACES) {
  const group = new THREE.Group(); group.name = 'look_models';
  const q = new THREE.Quaternion(), e = new THREE.Euler(), by = new Map(), mats = new Map(); let tris = 0;
  // 변형마다 밑면 가운데를 원점으로
  const base = {}; for (const [n, parts] of Object.entries(models)) base[n] = parts.map((p) => { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; return new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2); });
  for (const [n, va, x, y, z, ry, s, rx = 0, rz = 0] of places) {
    if (!models[n]) throw new Error(`모델 없음: ${n}`);
    const ids = va === '*' ? models[n].map((_, i) => i) : [va % models[n].length], o = base[n][ids[0]];
    for (const i of ids) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry % TAU, rz, 'YXZ')), new THREE.Vector3(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); const k = `${n}|${i}`; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  }
  for (const [k, xs] of by) {
    const [n, i] = k.split('|'), { geo, mat } = models[n][+i];
    if (!mats.has(mat)) { mat.name = `MODEL_${n}`; mat.envMapIntensity = 1; if (LEAF.has(n)) { mat.alphaTest = 0.4; mat.transparent = false; mat.side = THREE.DoubleSide; } mats.set(mat, n); }
    const im = new THREE.InstancedMesh(geo, mat, xs.length); im.name = `look_model_${n}_${i}`; xs.forEach((m, j) => im.setMatrixAt(j, m));
    im.userData.noAO = LEAF.has(n); im.castShadow = !SMALL.has(n); im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); tris += (geo.index.count / 3) * xs.length;
  }
  return { group, tris };
}
