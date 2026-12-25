/**
 * unreal/tools/fetch.mjs: 사진 재질과 소품 모델의 원본(Poly Haven, CC0)을 받는다. 웹판은 1K 로 줄여 썼지만 여기서는 2K(기본) 또는 4K 를 그대로 쓴다.
 *   node unreal/tools/fetch.mjs [--res 2k|4k]
 * 나오는 것 (unreal/JoseonCQB/Import/): tex/<묶음>_{a 색,n 노멀(OpenGL),m AO·거칠기·금속,h 높이}.jpg, models/<이름>_<번호>.glb, models.json, models.bin
 * 받은 원본은 unreal/cache/ 에 남아 다시 받지 않는다.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import manifest from '../../src/materials/photo/manifest.js';
import free from '../../src/look/models/manifest.js';
import { openGltf } from './glbread.mjs';
import { pack } from './glb.mjs';
const HERE = dirname(fileURLToPath(import.meta.url)), IMPORT = join(HERE, '..', 'JoseonCQB', 'Import'), CACHE = join(HERE, '..', 'cache'), i = process.argv.indexOf('--res'), res = i < 0 ? '2k' : process.argv[i + 1];
if (!['1k', '2k', '4k'].includes(res)) throw new Error('--res 는 1k, 2k, 4k 가운데 하나');
const jobs = []; let got = 0, bytes = 0;
async function get(url, to) {
  if (existsSync(to)) return to; mkdirSync(dirname(to), { recursive: true });
  for (let n = 1; ; n++) try {
    const r = await fetch(url, { headers: { 'User-Agent': 'asset-fetch/1.0' } }); if (!r.ok) throw new Error(`${r.status}`); const b = Buffer.from(await r.arrayBuffer()), want = +r.headers.get('content-length'); if (want && want !== b.length) throw new Error('덜 받았다');
    writeFileSync(`${to}.part`, b); renameSync(`${to}.part`, to); got++; bytes += b.length; return to;
  } catch (e) { if (n >= 4) throw new Error(`${url}: ${e.message}`); await new Promise((r) => setTimeout(r, 1000 * 2 ** n)); }
}
async function pool(list, n = 6) { const it = list[Symbol.iterator](); await Promise.all(Array.from({ length: n }, async () => { for (const f of it) await f(); })); }

/* 재질 */
mkdirSync(join(IMPORT, 'tex'), { recursive: true });
for (const [name, s] of Object.entries(manifest.sets)) for (const [k, m] of [['a', 'diff'], ['n', 'nor_gl'], ['m', 'arm'], ['h', 'disp']]) {
  const to = join(IMPORT, 'tex', `${name}_${k}.jpg`);
  if (s.crop) { copyFileSync(join(HERE, '..', 'assets', `${name}_${k}.jpg`), to); continue; } // 원본의 한 귀퉁이만 쓰는 재질은 잘라 둔 것을 쓴다
  jobs.push(async () => copyFileSync(await get(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/${res}/${s.asset}/${s.asset}_${m}_${res}.jpg`, join(CACHE, 'tex', `${s.asset}_${m}_${res}.jpg`)), to));
}
await pool(jobs);

/* 소품 모델: 웹판이 이 지도에 놓는 것만. 변형마다 파일 하나, 노드 변환을 먹여 둔다 */
const { PLACES } = await import('../../src/look/maps/pimat.js'), LEAF = new Set(['shrub', 'bush', 'weed', 'fern']), KEEP = { shrub: 3, bush: 3, weed: 4, fern: 3 }, parts = {}; mkdirSync(join(IMPORT, 'models'), { recursive: true });
await pool([...new Set(PLACES.map((p) => p[0]))].map((name) => async () => {
  const id = free[name].asset, dir = join(CACHE, 'models', id), files = JSON.parse(readFileSync(await get(`https://api.polyhaven.com/files/${id}`, join(dir, 'files.json')))), g = files.gltf[res].gltf, at = join(dir, res);
  await get(g.url, join(at, 'model.gltf')); for (const [p, f] of Object.entries(g.include)) await get(f.url, join(at, p));
  const G = await openGltf(join(at, 'model.gltf')), J = G.json, list = [], walk = (n, m) => { const o = J.nodes[n], l = o.matrix ? new THREE.Matrix4().fromArray(o.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(o.translation ?? [0, 0, 0])), new THREE.Quaternion(...(o.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(o.scale ?? [1, 1, 1]))), w = m.clone().multiply(l); if (o.mesh !== undefined) list.push([n, o.mesh, w]); o.children?.forEach((c) => walk(c, w)); };
  J.scenes[J.scene ?? 0].nodes.forEach((n) => walk(n, new THREE.Matrix4())); list.sort((a, b) => a[0] - b[0]);
  parts[name] = list.slice(0, KEEP[name] ?? 99).map(([, mesh, w], k) => {
    const file = `SM_model_${name}_${k}`, json = { asset: { version: '2.0', generator: 'joseon-cqb' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: file, mesh: 0 }], meshes: [{ name: file, primitives: [] }], accessors: [], bufferViews: [], buffers: [], images: [], textures: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], materials: [] }, chunks = []; let off = 0;
    const put = (b, target) => { const v = json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }) - 1, pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return v; }, raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength), acc = (a, type, comp, target, extra = {}) => json.accessors.push({ bufferView: put(raw(a), target), componentType: comp, count: a.length / { SCALAR: 1, VEC2: 2, VEC3: 3 }[type], type, ...extra }) - 1;
    const mats = new Map(), tex = new Map(), slot = (t) => { if (!t) return undefined; if (!tex.has(t.index)) { const { bytes: b, mime } = G.image(J.textures[t.index].source); json.textures.push({ sampler: 0, source: json.images.push({ mimeType: mime, bufferView: put(b) }) - 1 }); tex.set(t.index, json.textures.length - 1); } return { index: tex.get(t.index) }; };
    const matOf = (m) => { if (!mats.has(m)) { const s = J.materials[m], p = s.pbrMetallicRoughness ?? {}; mats.set(m, json.materials.push({ name: `M_model_${name}_${m}`, doubleSided: true, ...(LEAF.has(name) ? { alphaMode: 'MASK', alphaCutoff: 0.4 } : {}), ...(s.normalTexture ? { normalTexture: slot(s.normalTexture) } : {}), pbrMetallicRoughness: { ...(p.baseColorTexture ? { baseColorTexture: slot(p.baseColorTexture) } : { baseColorFactor: p.baseColorFactor ?? [1, 1, 1, 1] }), ...(p.metallicRoughnessTexture ? { metallicRoughnessTexture: slot(p.metallicRoughnessTexture) } : { roughnessFactor: p.roughnessFactor ?? 1, metallicFactor: p.metallicFactor ?? 0 }) } }) - 1); } return mats.get(m); };
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], nm = new THREE.Matrix3().getNormalMatrix(w), v = new THREE.Vector3(); let tris = 0;
    for (const p of J.meshes[mesh].primitives) {
      const P = G.read(p.attributes.POSITION), N = G.read(p.attributes.NORMAL), idx = Uint32Array.from(p.indices !== undefined ? G.read(p.indices, true) : Array.from({ length: P.length / 3 }, (_, q) => q)), a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
      for (let q = 0; q < P.length; q += 3) { v.fromArray(P, q).applyMatrix4(w).toArray(P, q); for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], P[q + c]); b[c] = Math.max(b[c], P[q + c]); } v.fromArray(N, q).applyMatrix3(nm).normalize().toArray(N, q); }
      if (w.determinant() < 0) for (let q = 0; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; }
      json.meshes[0].primitives.push({ material: matOf(p.material), indices: acc(idx, 'SCALAR', 5125, 34963), attributes: { POSITION: acc(P, 'VEC3', 5126, 34962, { min: a, max: b }), NORMAL: acc(N, 'VEC3', 5126, 34962), TEXCOORD_0: acc(G.read(p.attributes.TEXCOORD_0), 'VEC2', 5126, 34962) } });
      for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], a[c]); max[c] = Math.max(max[c], b[c]); } tris += idx.length / 3;
    }
    json.buffers.push({ byteLength: off }); writeFileSync(join(IMPORT, 'models', `${file}.glb`), pack(json, Buffer.concat(chunks))); return { file, min, max, tris, leaf: LEAF.has(name) };
  });
}), 4);
/* 놓을 자리: models.js 의 placeModels 와 같은 셈 */
const by = new Map(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
for (const [n, va, x, y, z, ry, k, rx = 0, rz = 0] of PLACES) {
  const L = parts[n], ids = va === '*' ? L.map((_, a) => a) : [va % L.length], o = L[ids[0]];
  for (const a of ids) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry % (Math.PI * 2), rz, 'YXZ')), new THREE.Vector3(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-(o.min[0] + o.max[0]) / 2, -o.min[1], -(o.min[2] + o.max[2]) / 2)); m.decompose(p, q, s); if (!by.has(L[a])) by.set(L[a], []); by.get(L[a]).push(p.x * 100, p.z * 100, p.y * 100, -q.x, -q.z, -q.y, q.w, s.x, s.z, s.y, 1, 1, 1, 0, 1, 0, 0, 0, 0); }
}
const meshes = [], rows = []; for (const [m, r] of by) { meshes.push({ name: m.file, material: null, shadow: true, first: rows.length / 19, count: r.length / 19, triangles: m.tris, min: [m.min[0] * 100, m.min[2] * 100, m.min[1] * 100], max: [m.max[0] * 100, m.max[2] * 100, m.max[1] * 100] }); for (const f of r) rows.push(f); }
writeFileSync(join(IMPORT, 'models.bin'), Buffer.from(Float32Array.from(rows).buffer)); writeFileSync(join(IMPORT, 'models.json'), JSON.stringify({ format: 1, instanceFloats: 19, instances: rows.length / 19, meshes }));
console.log(JSON.stringify({ 새로받은파일: got, MB: +(bytes / 1048576).toFixed(1), 해상도: res, 소품모양: meshes.length, 소품자리: rows.length / 19, 소품삼각형: meshes.reduce((a, m) => a + m.triangles * m.count, 0) }));
