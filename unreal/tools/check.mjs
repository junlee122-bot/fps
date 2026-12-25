/**
 * unreal/tools/check.mjs: 내보낸 것이 웹판과 같은지 잰다.
 *   node unreal/tools/check.mjs
 * 1) 자리: 언리얼 좌표로 되돌린 꼭짓점이 웹판의 세계 좌표와 같은가 (한 자리마다 8점)
 * 2) 파일: glb 마다 상자가 village.json 과 같은가
 * 4) 몸: C++ (JcBody) 와 웹판 body.js 가 같은 입력에서 같은 뼈 자리, 같은 맞는 자리, 같은 총 자리를 내는가
 * 5) 길: C++ (JcBrain 의 FNav) 와 웹판 nav.js 가 같은 길을 찾는가  6) 판단: 적 여섯을 90초씩 혼자 돌려 걷고 보고 쏘는지 본다
 * 3) 탄도: C++ (JcCore.cpp) 와 웹판이 같은 광선에서 같은 층, 같은 두께, 같은 남은 힘을 내는가. C++ 컴파일러(clang++ 나 g++)가 있을 때만 잰다
 */
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { PhysicsWorld } from '../../src/physics/index.js';
import { collectRayChain } from '../../src/physics/raychain.js';
import { SURFACES, computePenetration } from '../../src/core/surfaces.js';
import { WEAPONS } from '../../src/weapons/params.js';
import { Weapon } from '../../src/weapons/weapon.js';
import { MAPS } from '../../src/look/maps.js';
import { openGltf } from './glbread.mjs';
import { buildBody } from '../../src/look/body.js';
import { buildNav, propCells } from '../../src/look/nav.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const HERE = dirname(fileURLToPath(import.meta.url)), IMPORT = join(HERE, '..', 'JoseonCQB', 'Import'), CORE = join(HERE, '..', 'JoseonCQB', 'Source', 'JoseonCQB', 'Core'); let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? '통과' : '실패'}  ${t}`); };

const { buildWorld } = await MAPS.pimat.load(), physics = new PhysicsWorld(), world = buildWorld(new THREE.Scene(), physics); physics.build(); world.group.updateMatrixWorld(true); world.props.group.updateMatrixWorld(true);
const J = JSON.parse(readFileSync(join(IMPORT, 'village.json'))), raw = readFileSync(join(IMPORT, 'village.bin')), B = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), F = J.instanceFloats;

/* 1) 웹판의 모든 자리에서 꼭짓점 여덟 개의 세계 좌표를 구하고, 내보낸 파일(glb 와 village.bin)에서 같은 꼭짓점을 언리얼 셈으로 구해 견준다 */
{
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), v = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), files = new Map(), at = new Map(), key = (x, y, z) => `${x},${y},${z}`, near = [0, -1, 1]; let n = 0, worst = 0, over = 0, neg = 0;
  for (const m of J.meshes) { const G = await openGltf(join(IMPORT, 'meshes', `${m.name}.glb`)); files.set(m, G.read(G.json.meshes[0].primitives[0].attributes.POSITION)); for (let i = 0; i < m.count; i++) { const r = B.subarray((m.first + i) * F, (m.first + i) * F + 10), k = key(...[0, 1, 2].map((c) => Math.round(r[c]))); if (Math.min(r[7], r[8], r[9]) <= 0) neg++; if (!at.has(k)) at.set(k, []); at.get(k).push([m, r]); } }
  for (const root of [world.group, world.props.group]) root.traverse((o) => {
    if (!o.isMesh) return; for (let a = o; a; a = a.parent) if (!a.visible) return; const P = o.geometry.attributes.position, pick = Array.from({ length: 8 }, (_, i) => Math.floor((i * (P.count - 1)) / 7));
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      if (o.isInstancedMesh) { o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); } else W.copy(o.matrixWorld); n++; t.setFromMatrixPosition(W); const want = pick.map((k) => { v.fromBufferAttribute(P, k).applyMatrix4(W); return [v.x * 100, v.z * 100, v.y * 100]; }), c = [t.x, t.z, t.y].map((x) => Math.round(x * 100)); let best = Infinity;
      search: for (const dx of near) for (const dy of near) for (const dz of near) for (const [m, r] of at.get(key(c[0] + dx, c[1] + dy, c[2] + dz)) ?? []) {
        const V = files.get(m); if (V.length !== P.count * 3) continue; let e = 0; q.set(r[3], r[4], r[5], r[6]); s.set(r[7], r[8], r[9]);
        for (let k = 0; k < 8 && e < best; k++) { const j = pick[k] * 3; v.set(V[j] * 100, V[j + 2] * 100, V[j + 1] * 100).multiply(s).applyQuaternion(q); e = Math.max(e, Math.hypot(v.x + r[0] - want[k][0], v.y + r[1] - want[k][1], v.z + r[2] - want[k][2])); } best = Math.min(best, e); if (best < 1e-3) break search;
      }
      worst = Math.max(worst, best); if (!(best < 0.06)) over++;
    }
  });
  say(n === J.instances && over === 0 && neg === 0, `자리 ${n}개(내보낸 것 ${J.instances}개), 가장 큰 어긋남 ${worst.toFixed(4)} cm, 음수 배율 ${neg}`);
}
/* 2) */
{
  let worst = 0, count = 0; const files = [...J.meshes.map((m) => ['meshes', m]), ...(existsSync(join(IMPORT, 'models.json')) ? JSON.parse(readFileSync(join(IMPORT, 'models.json'))).meshes.map((m) => ['models', m]) : [])];
  for (const [dir, m] of files) { const { json } = await openGltf(join(IMPORT, dir, `${m.name}.glb`)); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of json.meshes[0].primitives) { const a = json.accessors[p.attributes.POSITION]; for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], a.min[c]); hi[c] = Math.max(hi[c], a.max[c]); } } [[lo, m.min], [hi, m.max]].forEach(([g, u]) => { worst = Math.max(worst, Math.abs(g[0] * 100 - u[0]), Math.abs(g[2] * 100 - u[1]), Math.abs(g[1] * 100 - u[2])); }); count++; }
  say(worst < 0.01, `모양 파일 ${count}개, 상자의 가장 큰 차이 ${worst.toFixed(5)} cm`);
}
/* 3) */
const cc = ['clang++', 'g++'].find((c) => spawnSync(c, ['--version']).status === 0);
if (!cc) console.log('건너뜀 탄도 대조: C++ 컴파일러가 없다');
else {
  const dir = mkdtempSync(join(tmpdir(), 'jc-')), N = 20000; let seed = 20261226; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, rays = new Float64Array(N * 6);
  for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, e = (rnd() - 0.5) * 0.7; rays.set([rnd() * 84 - 42, 0.6 + rnd() * 1.4, rnd() * 84 - 42, Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], i * 6); }
  writeFileSync(join(dir, 'rays.bin'), Buffer.from(rays.buffer));
  const b = spawnSync(cc, ['-std=c++17', '-O2', '-Wall', '-Wextra', '-Wshadow', '-Werror', '-I', CORE, ...['JcCore', 'JcBody', 'JcBrain'].map((f) => join(CORE, `${f}.cpp`)), join(HERE, 'coretest.cpp'), '-o', join(dir, 'coretest')], { encoding: 'utf8' }); if (b.status !== 0) { say(false, `C++ 컴파일: ${b.stderr}`); process.exit(1); }
  const run = (...a) => { const r = spawnSync(join(dir, 'coretest'), a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) { say(false, `C++ 실행 ${a[0]}: ${r.stderr || r.signal}`); process.exit(1); } return r.stdout.trimEnd().split('\n'); }, doubles = (name, list) => { const f = join(dir, name); writeFileSync(f, Buffer.from(Float64Array.from(list).buffer)); return f; };
  const lines = run('rays', join(IMPORT, 'ballistics.bin'), join(dir, 'rays.bin')), ids = Object.keys(SURFACES), W = Object.values(WEAPONS), head = lines.shift().split(' '); let diff = 0, layers = 0, thick = 0, energy = 0, stops = 0, first = null;
  say(+head[0] === physics.static.triCount && +head[1] === physics.static.nodeCount, `탄도 삼각형 ${head[0]}, 나무 마디 ${head[1]} (웹판 ${physics.static.triCount}, ${physics.static.nodeCount})`);
  for (let i = 0; i < N; i++) {
    const c = collectRayChain(physics.static, ...rays.subarray(i * 6, i * 6 + 6), 120), p = lines[i].split(' '), n = +p[0]; layers += c.layers.length; let same = n === c.layers.length && (p[1] === '1') === c.blocked;
    for (let k = 0; k < n && same; k++) { const a = c.layers[k]; same = ids.indexOf(a.surface) === +p[2 + k * 2]; thick = Math.max(thick, Math.abs(a.thicknessCm - +p[3 + k * 2])); }
    if (same) W.forEach((w, k) => { const x = computePenetration(w.energy, c.layers.map((l) => ({ surface: l.surface, thicknessCm: l.thicknessCm / w.k }))), at = 2 + n * 2 + k * 2; energy = Math.max(energy, Math.abs(x.residual - +p[at])); if ((x.stoppedAt ?? -1) !== +p[at + 1]) stops++; });
    if (!same) { diff++; first ??= i; }
  }
  say(diff === 0 && stops === 0 && thick < 1e-6 && energy < 1e-6, `광선 ${N}개, 층 ${layers}개: 층이 다른 광선 ${diff}, 멈춘 자리가 다른 것 ${stops}, 두께 차이 최대 ${thick.toExponential(1)} cm, 남은 힘 차이 최대 ${energy.toExponential(1)} J${first === null ? '' : ` (처음 다른 광선 ${first})`}`);
  /* 총기 상태: 같은 입력을 60 fps 로 40초. 난수 자리는 0.5(좌우 반동 0)로 맞춘다 */
  let off = 0; const S = lines.slice(N); let at = 0;
  for (const id of Object.keys(WEAPONS)) { const w = new Weapon(id); w._rand = () => 0.5; for (let f = 0; f < 2400; f++) { const t = f / 60, fire = w.update(1 / 60, { trigger: (t % 5) < 3, ads: (t % 7) < 3.5, reload: f % 600 === 599 }); if (fire) w.commitFire(); const g = S[at++].split(' '); if (+g[0] !== w.ammo || Math.abs(+g[1] - w.adsBlend) > 1e-9 || Math.abs(+g[2] - w.recoilPitch) > 1e-9 || (g[3] === '1') !== w.reloading) off++; } }
  say(off === 0, `총기 상태 세 자루 × 2,400프레임: 다른 프레임 ${off}`);

  /* 4) 웹판의 몸을 원본 GLB 로 세우고 같은 10초를 돌린다: 걷기, 뛰기, 옆걸음, 뒷걸음, 앉기, 겨누기, 장전, 반동, 맞음, 쓰러짐 */
  {
    const cast = JSON.parse(readFileSync(join(HERE, '../../src/look/chars/cast.json'))), def = { ...cast.models.dokkaebi }, G = await openGltf(join(HERE, '../assets/dokkaebi.glb')), g = G.json, clean = (n) => (n ?? '').replace(/[\[\].:/]/g, ''), joints = new Set(g.skins[0].joints), nodes = g.nodes.map((n, i) => { const o = joints.has(i) ? new THREE.Bone() : new THREE.Group(); o.name = clean(n.name); if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); } return o; });
    g.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c]))); const scene = new THREE.Group(); g.scenes[0].nodes.forEach((i) => scene.add(nodes[i])); scene.updateMatrixWorld(true);
    const at = g.nodes.findIndex((n) => n.mesh !== undefined), prim = g.meshes[0].primitives[0], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(G.read(prim.attributes.POSITION), 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(G.read(prim.attributes.JOINTS_0, true)), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(G.read(prim.attributes.WEIGHTS_0), 4)); geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(G.read(prim.indices, true)), 1));
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()), ib = G.read(g.skins[0].inverseBindMatrices); mesh.normalizeSkinWeights(); nodes[at].add(mesh); mesh.bind(new THREE.Skeleton(g.skins[0].joints.map((j) => nodes[j]), g.skins[0].joints.map((_, k) => new THREE.Matrix4().fromArray(ib, k * 16))), new THREE.Matrix4());
    const NAMES = ['idle', 'walk', 'run', 'hit', 'fallback', 'fallfront', 'stance', 'kneel'], animations = g.animations.map((an, i) => new THREE.AnimationClip(NAMES[i], -1, an.channels.map((c) => { const s = an.samplers[c.sampler], T = c.target.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack, t = new T(`${nodes[c.target.node].name}.${{ rotation: 'quaternion', translation: 'position', scale: 'scale' }[c.target.path]}`, G.read(s.input), G.read(s.output)); if (s.interpolation === 'STEP') t.setInterpolation(THREE.InterpolateDiscrete); return t; })));
    def.gltf = { scene, animations }; const body = buildBody({ name: 't', def, clone, arm: { object: new THREE.Group(), def: cast.arms.carbine } }), S = body.state, rowsIn = [], want = [], names = [], N4 = 720;
    for (let f = 0; f < N4; f++) {
      const t = f / 60, k = Math.floor(t), a = t * 0.7, sp = [0, 1.2, 3.2, 4.8, 2.3, 2.3, 1.7, 0, 0, 3.2, 0, 0][k], way = a + [0, 0, 0, 0, 1.4, 2.9, 0, 0, 0, 0.6, 0, 0][k]; S.x = Math.sin(t) * 2; S.y = 0.1; S.z = t; S.yaw = a; S.pitch = 0.35 * Math.sin(t * 1.3); S.vx = Math.sin(way) * sp; S.vz = Math.cos(way) * sp; S.crouch = k === 6 || k === 7 ? 1 : 0; S.ready = k === 3 ? 0 : k === 1 ? 0.55 : 1; S.sprint = k === 3; S.reload = k === 8 ? t - 8 : -1;
      const ev = f === 545 || f === 550 || f === 555 ? 1 : f === 580 ? 2 : f === 640 ? 3 : 0; if (ev === 1) body.recoil(); if (ev === 2) body.jolt(); if (ev === 3) body.die(1.1, 'fallback'); rowsIn.push(S.x, S.y, S.z, S.yaw, S.pitch, S.vx, S.vz, S.crouch, S.ready, S.reload, S.sprint ? 1 : 0, ev); body.pose(1 / 60); if (f % 10) continue; body.root.updateMatrixWorld(true); body.gun.updateMatrixWorld(true);
      const v = new THREE.Vector3(), row = { bones: Object.fromEntries(Object.entries(body.bones).map(([n, b]) => [n, v.setFromMatrixPosition(b.matrixWorld).toArray()])), caps: body.shapes().flatMap((s) => [...s.p.toArray(), ...s.q.toArray(), s.r]), gun: v.set(0.1, 0.2, -0.5).applyQuaternion(body.gun.quaternion).add(body.gun.position).toArray() }; want.push(row);
    }
    const out = run('body', join(IMPORT, 'actors/enemy_pose.bin'), doubles('frames.bin', rowsIn)); names.push(...out.shift().trim().split(' ')); let bone = 0, cap = 0, gunE = 0, where = '';
    out.forEach((l, i) => { const p = l.trim().split(' ').map(Number), w = want[i]; names.forEach((n, k) => { if (/Hand(Index|Middle|Ring|Pinky|Thumb)/.test(n)) return; const b = w.bones[n], e = Math.hypot(p[k * 3] - b[0], p[k * 3 + 1] - b[1], p[k * 3 + 2] - b[2]); if (e > bone) { bone = e; where = `${n} ${(i / 6).toFixed(1)}초`; } }); const c = names.length * 3; w.caps.forEach((x, k) => { cap = Math.max(cap, Math.abs(p[c + k] - x)); }); const e = c + w.caps.length; gunE = Math.max(gunE, Math.hypot(p[e] - w.gun[0], p[e + 1] - w.gun[1], p[e + 2] - w.gun[2])); });
    say(bone < 0.002 && cap < 0.002 && gunE < 0.002, `몸 ${names.length}뼈, ${out.length}장면(12초): 뼈 어긋남 최대 ${(bone * 1000).toFixed(3)} mm (${where}), 맞는 자리 ${(cap * 1000).toFixed(3)} mm, 총 ${(gunE * 1000).toFixed(3)} mm`);
  }
  /* 5) */
  {
    const raw = readFileSync(join(IMPORT, 'nav.bin')), n = raw.readUInt32LE(4), H = new Float32Array(raw.buffer.slice(raw.byteOffset + 16, raw.byteOffset + raw.byteLength)), half = 46, cell = 0.4, col = (v) => Math.floor((v + half) / cell); void propCells;
    // 웹판의 격자를 같은 높이표로 다시 세운다: 갈 수 없는 칸은 막힌 칸으로
    const map = MAPS.pimat, nav = buildNav({ raycast: (x, y, z) => { const h = H[col(z) * n + col(x)]; return h > -900 ? h : null; }, overlap: () => false, from: Object.values(map.spawn).map((s) => s.at) }), list = [], want = [];
    for (let i = 0; i < 300; i++) { const a = nav.point(nav.cells[Math.floor(rnd() * nav.count)]), b = nav.point(nav.cells[Math.floor(rnd() * nav.count)]); list.push(...a, ...b); const w = nav.path(a, b) ?? []; let L = 0, p = nav.point(nav.nearest(a[0], a[2], a[1])); for (const q of w) { L += Math.hypot(q[0] - p[0], q[2] - p[2]); p = q; } want.push([w.length, L]); }
    const out = run('nav', join(IMPORT, 'nav.bin'), doubles('pairs.bin', list)), cells = +out.shift(); let lost = 0, far = 0; out.forEach((l, i) => { const [c, L] = l.split(' ').map(Number); if ((c > 0) !== (want[i][0] > 0)) lost++; far = Math.max(far, Math.abs(L - want[i][1]) / Math.max(want[i][1], 1)); });
    say(cells === nav.count && lost === 0 && far < 0.03, `길 칸 ${cells}개(웹판 ${nav.count}), 300쌍: 한쪽만 찾은 길 ${lost}, 길이 차이 최대 ${(far * 100).toFixed(2)}%`);
  }
  /* 6) */
  {
    const out = run('brain', join(IMPORT, 'ballistics.bin'), join(IMPORT, 'nav.bin'), doubles('posts.bin', J.hold.out.concat(J.hold.in).flatMap(([x, y, z]) => [x / 100, z / 100, y / 100]))).map((l) => l.split(' ').map(Number));
    say(out.every(([walked, , see, shot, shots]) => walked > 30 && see >= 60 && shot >= 60 && shot > see && shots >= 5), `적 여섯, 90초씩: ${out.map(([w, off, see, shot, shots, re]) => `${w}m 걷고 ${(see - 60).toFixed(2)}초에 보고 ${(shot - see).toFixed(2)}초 뒤 첫 발, ${shots}발, 장전 ${re}, 막힘 ${off}`).join(' | ')}`);
  }
  rmSync(dir, { recursive: true, force: true });
}
process.exit(bad ? 1 : 0);
