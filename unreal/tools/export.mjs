/**
 * unreal/tools/export.mjs: 웹판의 피맛골을 언리얼이 읽을 꼴로 내보낸다.
 *
 *   node unreal/tools/export.mjs          (저장소 맨 위에서, npm ci 를 한 번 한 뒤)
 *
 * 나오는 것 (unreal/JoseonCQB/Import/, 저장소에는 올리지 않는다):
 *   meshes/<이름>.glb   서로 다른 모양 하나에 파일 하나
 *   village.json        모양과 재질과 놓을 자리의 목록, 등불, 시작 자리, 재질 값
 *   village.bin         놓을 자리 (자리마다 float32 19개: 위치 cm 3, 회전 쿼터니언 4, 배율 3, 색 3, 나뭇결 축 3, 무늬 밀기 3)
 *   collision.glb       사람이 부딪히는 면 (눈에 안 보임)
 *   ballistics.bin      총알이 지나는 면과 재질표 (웹판과 같은 좌표: m, y 위)
 *
 * 좌표: three.js (x 동, y 위, z 남, 오른손, m) → 언리얼 (x, z, y, 왼손, cm). glTF 를 읽는 언리얼의 규칙과 같다.
 */
import { copyFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { PhysicsWorld, surfaceName } from '../../src/physics/index.js';
import { SURFACES, PenClass } from '../../src/core/surfaces.js';
import { WEAPONS, PENETRATE_RATIO } from '../../src/weapons/params.js';
import { HANDLING } from '../../src/weapons/weapon.js';
import { TRIAL1 } from '../../src/look/trial1.js';
import { MAPS } from '../../src/look/maps.js';
import manifest from '../../src/materials/photo/manifest.js';
import { buildNav, propCells } from '../../src/look/nav.js';
import { writeGlb } from './glb.mjs';
import { buildFoliage } from '../../src/look/foliage.js';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, '..', 'JoseonCQB', 'Import');
const map = MAPS.pimat, { buildWorld, PLACES } = await map.load();

/* ---------------------------------------------------------------- 1. 웹판과 같은 순서로 지도를 짓는다 */
const named = {}, mats = new Proxy(named, { get: (t, k) => (typeof k === 'string' ? (t[k] ??= new THREE.MeshBasicMaterial({ name: k })) : undefined) });
const matOf = new Proxy({}, { get: (_, k) => k });               // 표면 태그 = 재질 이름
const physics = new PhysicsWorld(), scene = new THREE.Scene(), world = buildWorld(scene, physics, { mats, matOf });
physics.build(); scene.updateMatrixWorld(true); world.props.group.updateMatrixWorld(true);

/** src/look/index.js 의 dressWorld 와 같은 규칙 */
function look(o) {
  let key = o.material.name === 'ROOF_TILE_UV' ? 'ROOF_TILE' : o.material.name; const tag = o.userData.surface;
  if (map.swap?.[tag] && key === tag) return map.swap[tag];
  if (o.parent === world.group) for (const [re, k] of TRIAL1.assign) if (re.test(o.name) && TRIAL1.variants[k].of === tag) return k;
  return key;
}

/** 나뭇결의 방향과 무늬 밀기: src/materials/surface-shader.js 의 vSurfAxis, surfOriginOffset 과 같은 셈 (축은 웹판 좌표) */
const ax = new THREE.Vector3(), m3 = new THREE.Matrix3();
function grain(g, W) {
  const d = g.attributes.aBoxDims; ax.set(0, 1, 0); if (d) { const [x, y, z] = [d.getX(0), d.getY(0), d.getZ(0)]; if (x >= y && x >= z) ax.set(1, 0, 0); else if (z >= y) ax.set(0, 0, 1); }
  ax.applyMatrix3(m3.setFromMatrix4(W)).normalize(); return [Math.abs(ax.x), Math.abs(ax.y), Math.abs(ax.z)];
}
function shift(x, y, z) {
  const u = (v, k) => Math.imul(Math.floor(v * 4 + 0.5), k) >>> 0; let h = (u(x, 0x9e3779b1) ^ (u(y, 0x85ebca77) << 7) ^ (u(z, 0xc2b2ae3d) >>> 3)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h >>>= 0;
  return [h & 0xffff, (h >>> 8) & 0xffff, (h >>> 16) & 0xffff].map((v) => (v / 65535) * 7);
}

/* 거울, 눌림, 앞뒤가 뒤집힌 삼각형 */
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), R = new THREE.Matrix4(), mirrored = new Map(), count = { baked: 0, turned: 0, total: 0 };
const copy = (g) => { const n = new THREE.BufferGeometry(); if (!g.attributes.normal) g.computeVertexNormals(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize), get = ['getX', 'getY', 'getZ']; for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a[get[c]](i); n.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } n.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i)); return n; };
const turnAll = (g) => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return g; };
const mirror = (g) => { const n = copy(g); for (const k of ['position', 'normal']) { const a = n.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } return turnAll(n); };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), nm = new THREE.Matrix3();
const skew = (g, W, R) => { const P = g.attributes.position, step = Math.max(1, P.count >> 6); let e = 0; for (let i = 0; i < P.count; i += step) { v1.fromBufferAttribute(P, i); v2.copy(v1).applyMatrix4(W); e = Math.max(e, v2.distanceTo(v1.applyMatrix4(R))); } return e; };
const baked = (g, W, o) => { const n = copy(g), P = n.attributes.position, N = n.attributes.normal; nm.getNormalMatrix(W); for (let i = 0; i < P.count; i++) { v1.fromBufferAttribute(P, i).applyMatrix4(W).sub(o); P.setXYZ(i, v1.x, v1.y, v1.z); v1.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); N.setXYZ(i, v1.x, v1.y, v1.z); } return n; };
/** 꼭짓점 법선과 반대로 감긴 삼각형을 돌려놓는다 */
const face3 = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function rewind(g) { const n = copy(g), a = n.index.array, P = n.attributes.position, N = n.attributes.normal; for (let i = 0; i < a.length; i += 3) { face3.forEach((x, k) => x.fromBufferAttribute(P, a[i + k])); const f = face3[1].sub(face3[0]).cross(face3[2].sub(face3[0])); v1.set(0, 0, 0); for (let k = 0; k < 3; k++) v1.add(v2.fromBufferAttribute(N, a[i + k])); if (f.dot(v1) < 0) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; count.turned++; } } return n; }

/* ---------------------------------------------------------------- 2. 같은 모양끼리 모은다 */
const kinds = new Map(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
for (const root of [world.group, world.props.group]) root.traverse((o) => {
  if (!o.isMesh) return; for (let a = o; a; a = a.parent) if (!a.visible) return;
  const mat = look(o), n = o.isInstancedMesh ? o.count : 1;
  const put = (id, geometry, row) => { let k = kinds.get(id); if (!k) kinds.set(id, (k = { geometry, mat, from: o.name, shadow: false, rows: [] })); k.shadow ||= o.castShadow; k.rows.push(row); };
  for (let i = 0; i < n; i++) {
    if (o.isInstancedMesh) { o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); } else W.copy(o.matrixWorld);
    if (o.isInstancedMesh && o.instanceColor) o.getColorAt(i, c); else c.setRGB(1, 1, 1, THREE.LinearSRGBColorSpace);
    const g = o.geometry, axis = grain(g, W); let id = `${g.uuid}|${mat}`, geo = g;
    // 뒤집어 놓은 자리(좌우 거울): 모양을 뒤집은 것을 따로 만들고 배율은 늘 양수로 둔다. 언리얼에서 앞뒤 면이 바뀌지 않는다
    if (W.determinant() < 0) { id += '|거울'; geo = mirrored.get(g) ?? mirrored.set(g, mirror(g)).get(g); W.multiply(FLIP); }
    W.decompose(p, q, s); let at = [p.x, p.y, p.z];
    // 비스듬히 눌린 자리: 위치·회전·배율로 나타낼 수 없으니 변형을 모양에 먹인다
    if (skew(geo, W, R.compose(p, q, s)) > 5e-4) { id += `|눌림${count.baked++}`; geo = baked(geo, W, p); q.identity(); s.set(1, 1, 1); }
    put(id, geo, [at[0] * 100, at[2] * 100, at[1] * 100, -q.x, -q.z, -q.y, q.w, s.x, s.z, s.y, c.r, c.g, c.b, ...axis, ...shift(...at)]);
  }
});

/* ---------------------------------------------------------------- 3. 쓴다 */
rmSync(join(OUT, 'meshes'), { recursive: true, force: true }); mkdirSync(join(OUT, 'meshes'), { recursive: true });
const clean = (t) => t.replace(/@.*/, '').replace(/^look_/, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
const used = new Map(), meshes = [], rows = []; let tris = 0, drawn = 0;
for (const k of kinds.values()) {
  let base = `SM_${clean(k.from) || 'part'}`; const n = used.get(base) ?? 0; used.set(base, n + 1); const name = n ? `${base}_${n}` : base;
  const g = rewind(k.geometry), box = new THREE.Box3().setFromBufferAttribute(g.attributes.position), t = (g.index?.count ?? g.attributes.position.count) / 3;
  writeFileSync(join(OUT, 'meshes', `${name}.glb`), writeGlb([{ name, position: g.attributes.position, normal: g.attributes.normal, uv: g.attributes.uv, index: g.index }]));
  // 언리얼에 들어간 크기가 맞는지 견줄 상자 (cm, 언리얼 축)
  meshes.push({ name, material: k.mat, shadow: k.shadow, first: count.total, count: k.rows.length, triangles: t, min: [box.min.x * 100, box.min.z * 100, box.min.y * 100], max: [box.max.x * 100, box.max.z * 100, box.max.y * 100] });
  for (const r of k.rows) rows.push(...r); count.total += k.rows.length; tris += t; drawn += t * k.rows.length;
}
writeFileSync(join(OUT, 'village.bin'), Buffer.from(Float32Array.from(rows).buffer));

/* 충돌: 사람은 STATIC 층만 부딪힌다 (웹판 MASK.CHARACTER) */
const S = physics.static, walk = []; for (let i = 0; i < S.triCount; i++) if (S.mask[i] & physics.layers.STATIC) walk.push(i);
const col = new Float32Array(walk.length * 9); walk.forEach((t, i) => col.set(S.pos.subarray(t * 9, t * 9 + 9), i * 9));
const cn = new Float32Array(walk.length * 9); walk.forEach((t, i) => { for (let v = 0; v < 3; v++) cn.set(S.nrm.subarray(t * 3, t * 3 + 3), i * 9 + v * 3); });
writeFileSync(join(OUT, 'collision.glb'), writeGlb([{ name: 'SM_Collision', position: { array: col, itemSize: 3 }, normal: { array: cn, itemSize: 3 } }]));

/* 탄도: "JCB1", 물체 수, 삼각형 수 | 물체마다 u8 재질, u8 덧칠 재질(255 없음), u16 층 | 삼각형마다 float32 9개, u32 물체 */
{
  const objs = S.objects, names = Object.keys(SURFACES), head = Buffer.alloc(12); head.write('JCB1', 0, 'ascii'); head.writeUInt32LE(objs.length, 4); head.writeUInt32LE(S.triCount, 8);
  const ob = Buffer.alloc(objs.length * 4); objs.forEach((o, i) => { ob[i * 4] = o.surface; ob[i * 4 + 1] = o.decal ? names.indexOf(o.decal) : 255; ob.writeUInt16LE(o.mask, i * 4 + 2); });
  if (objs.some((o) => new Set(o.surfaces).size > 1)) throw new Error('한 물체에 재질이 둘 이상이다: 형식을 넓혀야 한다');
  const tri = S.pos.subarray(0, S.triCount * 9), own = Uint32Array.from(S.object.subarray(0, S.triCount));
  writeFileSync(join(OUT, 'ballistics.bin'), Buffer.concat([head, ob, Buffer.from(tri.buffer, tri.byteOffset, tri.byteLength), Buffer.from(own.buffer)]));
}

/* 재질 값. photo.js 와 같은 셈으로 목표색을 미리 구한다 */
const materials = {}, uc = new THREE.Color(0x6f4a37), RECIPES_UNDER = { ROOF_SOIL: { color: uc.toArray(), pitch: 0.45, width: 0.14, ao: 0.35 } }; // 지붕 밑면의 서까래: src/materials/index.js 의 under, 색은 trial1.js
for (const key of [...new Set([...meshes.map((m) => m.material)])].sort()) {
  const v = TRIAL1.variants[key] ?? TRIAL1.materials[key]; if (!v?.photo) { materials[key] = { special: key }; continue; }
  const { set, lum, tint = null, contrast = 1, chroma = 1, rough = 1, normal = 1 } = v.photo, mean = manifest.sets[set].meanLinear, t = tint ?? mean, cl = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2], base = TRIAL1.variants[key] ? { ...TRIAL1.materials[v.of]?.shader, ...v.shader } : v.shader;
  materials[key] = { set, mean, target: t.map((x) => (cl + (x - cl) * chroma) * (lum / cl)), contrast, chroma, rough, normal, tilesPerM: base.scale ?? 1, grain: !!v.shader.photo?.grain, breakTiles: !!v.shader.photo?.breakTiles, grime: v.shader.photo?.grime ? [v.shader.photo.grime.height, v.shader.photo.grime.amount] : [1, 0], macro: base.macro ?? 0, under: RECIPES_UNDER[key] ?? null, twoSided: !!v.double, emissive: v.emissive ?? null };
}
const gun = Object.fromEntries(Object.entries(TRIAL1.gunMaterials).map(([k, v]) => { const { set, lum, tint, contrast = 1, chroma = 1, rough = 1, normal = 1 } = v.photo, cl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2]; return [k, { set, mean: manifest.sets[set].meanLinear, target: tint.map((x) => (cl + (x - cl) * chroma) * (lum / cl)), contrast, chroma, rough, normal, wear: v.wear ? [...v.wear.color.toArray(), 1] : [1, 1, 1, 0], wearRough: v.wear?.rough ?? 0.5, wearMetal: v.wear?.metal ?? 0, alt: v.alt ? [...v.alt.toArray(), 1] : [1, 1, 1, 0], metal: v.metal, emissive: v.emissive ?? null }]; }));

/* 길: 웹판과 같은 격자를 재어 높이만 적는다. "JCN1", 칸 수, 칸 크기 m, 반폭 m | float32 높이 m (갈 수 없는 칸 -999). 서 있을 자리도 웹판과 같은 셈으로 고른다 */
const hold = {}, cams = [], navCells = (() => {
  const SOFT = /foliage|grass|weed|leaf|rope|banner|hem|cloth|halo|flame|lamp|lantern/i, props = propCells((tri) => { const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; world.props.group.traverse((o) => { if (!o.isMesh || !o.visible || SOFT.test(o.name) || SOFT.test(o.material.name ?? '')) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count; for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, M); W.multiplyMatrices(o.matrixWorld, M); } else W.copy(o.matrixWorld); for (let i = 0; i < n; i += 3) { P.forEach((v, c) => v.fromBufferAttribute(a, ix ? ix.getX(i + c) : i + c).applyMatrix4(W)); tri(...P[0], ...P[1], ...P[2]); } } }); });
  const hit = (x, y, z, dx, dy, dz, d) => physics.raycast(x, y, z, dx, dy, dz, d), nav = buildNav({ top: map.top, solid: props.hits, raycast: (x, y, z) => { const h = hit(x, y, z, 0, -1, 0, y + 1); return h && Math.abs(h.ny) > 0.7 ? h.py : null; }, overlap: (x, y0, y1, z, r) => physics.static.overlapCapsule(x, y0, z, x, y1, z, r, 1, 0) > 0, from: Object.values(map.spawn).map((s) => s.at) });
  for (const [name, { hold: [cx, cz, R] }] of Object.entries(map.spawn)) {
    const near = nav.cells.map((k) => nav.point(k)).filter(([x, , z]) => Math.hypot(x - cx, z - cz) < R), step = Math.max(1, Math.floor(near.length / 360)), out = [], keep = [];
    for (let i = 0; i < near.length; i += step) { const [x, y, z] = near[i]; let shut = 0, far = 0; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, h = hit(x, y + 1.05, z, Math.sin(a), 0, Math.cos(a), 26), d = h ? h.t : 26; if (d < 2.2) shut++; far = Math.max(far, d); } out.push({ at: near[i], v: (shut >= 2 && shut <= 7 ? 2 : 0) + Math.min(far, 24) / 24 }); }
    out.sort((a, b) => b.v - a.v); for (const o of out) if (keep.length < 14 && keep.every((k) => Math.hypot(k[0] - o.at[0], k[2] - o.at[2]) > 5)) keep.push(o.at); hold[name] = keep;
  }
  // 재는 카메라: 시작점 둘과 서 있을 자리 여섯. 가장 멀리 트인 쪽을 본다
  for (const [k, list] of Object.entries(hold)) for (const [i, at] of [[map.spawn[k].at[0], 0, map.spawn[k].at[1]], ...list.slice(0, 3)].entries()) { let far = -1, best = 0; for (let d = 0; d < 24; d++) { const a = d * Math.PI / 12, h = hit(at[0], at[1] + 1.64, at[2], -Math.sin(a), 0, -Math.cos(a), 60), t = h ? h.t : 60; if (t > far) { far = t; best = a; } } cams.push({ name: `${k}${i}`, at, faceDeg: THREE.MathUtils.radToDeg(best) }); }
  const n = nav.size, f = new Float32Array(n * n).fill(-999), head = Buffer.alloc(16); for (const k of nav.cells) f[k] = nav.point(k)[1]; head.write('JCN1', 0, 'ascii'); head.writeUInt32LE(n, 4); head.writeFloatLE(nav.cell, 8); head.writeFloatLE((n * nav.cell) / 2, 12); writeFileSync(join(OUT, 'nav.bin'), Buffer.concat([head, Buffer.from(f.buffer)])); return nav.count;
})();

/* 솔잎과 풀: 웹판이 만든 판을 그대로 쓴다. 무늬 그림은 unreal/assets 의 PNG 를 쓰므로 여기서는 그리지 않는다 */
const foliage = (() => {
  const had = globalThis.document, pen = new Proxy({}, { get: (_, k) => (k === 'getImageData' ? () => ({ data: [] }) : () => {}), set: () => true }); globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  const g = buildFoliage(world.props, [null, null]); if (had === undefined) delete globalThis.document; else globalThis.document = had;
  return g.children.map((o) => {
    const a = o.geometry.attributes, name = `SM_foliage_${o.material.name.toLowerCase()}`, b = new THREE.Box3().setFromBufferAttribute(a.position); writeFileSync(join(OUT, 'meshes', `${name}.glb`), writeGlb([{ name, position: a.position, normal: a.normal, uv: new THREE.BufferAttribute(a.uv.array.map((v, i) => (i % 2 ? 1 - v : v)), 2), index: o.geometry.index }])); // 웹판 그림은 위아래가 뒤집혀 올라간다
    return { name, material: o.material.name, shadow: o.castShadow, triangles: o.geometry.index.count / 3, min: [b.min.x * 100, b.min.z * 100, b.min.y * 100], max: [b.max.x * 100, b.max.z * 100, b.max.y * 100] };
  });
})();
for (const f of ['pine_a', 'pine_n', 'grass_a']) copyFileSync(join(HERE, '..', 'assets', `${f}.png`), join(OUT, `${f}.png`));

const ue = (v) => [v.x * 100, v.z * 100, v.y * 100], face = (deg) => -90 - deg; // 웹판: 0 = 북(-z), 90 = 서(-x). 언리얼: 0 = +x(동), 90 = +y(남)
const spawn = Object.fromEntries(Object.entries(map.spawn).map(([k, v]) => [k, { at: [v.at[0] * 100, v.at[1] * 100, 0], yaw: face(v.faceDeg) }]));
const sun = TRIAL1.moods.day.sun, night = TRIAL1.moods.night;
writeFileSync(join(OUT, 'village.json'), JSON.stringify({
  format: 1, unit: 'cm, x 동, y 남, z 위', instanceFloats: 19, instances: count.total, meshes, foliage, materials, gunMaterials: gun,
  lanterns: world.props.lanterns.map(ue), fires: world.props.fires.map(ue), spawn, cams: cams.map(({ name, at: [x, y, z], faceDeg }) => ({ name, at: [x * 100, z * 100, y * 100 + 164], yaw: face(faceDeg), web: { at: [x, y + 1.64, z], faceDeg } })), hold: Object.fromEntries(Object.entries(hold).map(([k, v]) => [k, v.map(([x, y, z]) => [x * 100, z * 100, y * 100])])),
  sun: { day: { elev: sun.elev, azim: sun.azim, color: TRIAL1.moods.day.sunColor }, night: { elev: night.sun.elev, azim: night.sun.azim, color: night.sunColor } }, lamp: night.lamp,
}));
/* 규칙표: C++ 가 이 표를 그대로 품는다 (Source/JoseonCQB/Core/JcTables.inl) */
const cls = Object.values(PenClass), num = (x) => (Number.isInteger(x) ? `${x}.0` : `${x}`);
const inl = `// unreal/tools/export.mjs 가 만든 파일. 직접 고치지 않는다. 값의 주인은 src/core/surfaces.js, src/weapons/params.js, src/weapons/weapon.js 다
static const FSurface GSurfaces[] = {
${Object.values(SURFACES).map((x) => `\t{ "${x.id}", EPen::${x.penClass[0].toUpperCase()}${x.penClass.slice(1)}, ${num(x.energyRetain)}, ${num(x.density)}, ${num(x.ricochet)}, "${x.fx}" },`).join('\n')}
};
static const FWeapon GWeapons[] = {
${Object.values(WEAPONS).map((w) => { const h = HANDLING[w.id]; return `\t{ "${w.id}", ${num(w.k)}, ${num(w.energy)}, ${w.pellets}, ${h.fireIntervalS}, ${h.auto}, ${h.magazine}, ${num(h.reloadS)}, ${!!h.reloadPerShell}, ${num(h.adsInS)}, ${num(h.adsOutS)}, ${num(h.spreadHipDeg)}, ${num(h.spreadAdsDeg)}, ${num(h.recoilPitchDeg)}, ${num(h.recoilYawDeg)}, ${num(h.recoilRecoverPerS)}, ${num(h.camKickPitch)}, ${num(h.camKickYaw)}, ${num(h.adsMoveMul)} },`; }).join('\n')}
};
static const double GPenetrateRatio = ${PENETRATE_RATIO};
`;
if (cls.length !== 6 || Object.keys(SURFACES).some((k, i) => surfaceName(i) !== k)) throw new Error('표면 차례가 바뀌었다');
const inlPath = join(HERE, '..', 'JoseonCQB', 'Source', 'JoseonCQB', 'Core', 'JcTables.inl'); mkdirSync(dirname(inlPath), { recursive: true }); writeFileSync(inlPath, inl);
console.log(JSON.stringify({ 모양: meshes.length, 자리: count.total, 눌린자리: count.baked, 거울모양: mirrored.size, 돌려놓은삼각형: count.turned, 모양삼각형: tris, 그려질삼각형: Math.round(drawn), 사람충돌: walk.length, 탄도: S.triCount, 길칸: navCells, 재질: Object.keys(materials).length, 등불: world.props.lanterns.length }));
