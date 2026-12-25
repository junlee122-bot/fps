/**
 * unreal/tools/actors.mjs: 인물과 카빈을 언리얼이 읽을 꼴로 바꾼다.
 *   node unreal/tools/actors.mjs
 * 나오는 것 (unreal/JoseonCQB/Import/actors/): SK_Enemy.glb(뼈대와 동작 8개), SM_Carbine_*.glb(몸통, 탄창, 노리쇠, 왼팔, 오른팔), enemy.json, *.wav
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import info from '../../src/look/gun/carbine.js';
import { openGltf } from './glbread.mjs';
import { pack, writeGlb } from './glb.mjs';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), OUT = join(HERE, '..', 'JoseonCQB', 'Import', 'actors'); mkdirSync(OUT, { recursive: true });

/* ---------------------------------------------------------------- 카빈: 웹판은 한 덩어리다. 이어진 조각으로 나눈 뒤 자리로 이름을 붙인다 */
{
  const buf = readFileSync(join(ROOT, 'src/look/gun/carbine.bin')), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), out = {}, count = {};
  for (const { mat, vertices: n, triangles: t, off } of info.groups) {
    const P = new Float32Array(ab, off[0], n * 3), N = new Int8Array(ab, off[1], n * 4), T = new Float32Array(ab, off[2], n * 2), D = new Uint8Array(ab, off[3], n * 4), I = n > 65535 ? new Uint32Array(ab, off[4], t * 3) : new Uint16Array(ab, off[4], t * 3);
    const root = Array.from({ length: n }, (_, i) => i), find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; }, seen = new Map();
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 2e4)).join(); if (seen.has(k)) root[find(i)] = find(seen.get(k)); else seen.set(k, i); }
    for (let i = 0; i < I.length; i += 3) { root[find(I[i + 1])] = find(I[i]); root[find(I[i + 2])] = find(I[i]); }
    const box = new Map(); for (let i = 0; i < n; i++) { const r = find(i), b = box.get(r) ?? box.set(r, [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]).get(r); for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], P[i * 3 + c]); b[c + 3] = Math.max(b[c + 3], P[i * 3 + c]); } }
    const nameOf = (r) => {
      const b = box.get(r), x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2;
      if (mat === 'LEATHER' || mat === 'CLOTH') return x < 0 ? 'ArmL' : 'ArmR';
      if (mat === 'POLY' || (mat === 'BRASS' && b[4] < -0.012 && b[5] < -0.02 && b[2] > -0.08)) return 'Mag';
      if (mat === 'BRIGHT' && Math.abs(b[2] + 0.064) < 0.003 && Math.abs(b[5] + 0.010) < 0.003) return 'Bolt';
      return 'Body';
    };
    const part = {}; for (let i = 0; i < I.length; i += 3) (part[nameOf(find(I[i]))] ??= []).push(I[i], I[i + 1], I[i + 2]);
    for (const [name, idx] of Object.entries(part)) {
      const re = new Map(), take = []; const index = idx.map((v) => { let k = re.get(v); if (k === undefined) { k = take.length; re.set(v, k); take.push(v); } return k; });
      const pick = (A, s, w, f = 1) => Float32Array.from(take.flatMap((v) => Array.from({ length: w }, (_, c) => A[v * s + c] * f))), nrm = pick(N, 4, 3, 1 / 127);
      for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; for (let c = 0; c < 3; c++) nrm[i + c] /= l; }
      const col = pick(D, 4, 4, 1 / 255), lane = (c) => ({ array: Float32Array.from({ length: take.length * 2 }, (_, i) => (i % 2 ? 0 : col[(i >> 1) * 4 + c])), itemSize: 2 }); // 그늘, 마모, 보조색은 UV 1~3 에 싣는다. 꼭짓점 색은 가져올 때 감마가 바뀔 수 있다
      (out[name] ??= []).push({ name: `SM_Carbine_${name}`, material: `GUN_${mat}`, position: { array: pick(P, 3, 3), itemSize: 3 }, normal: { array: nrm, itemSize: 3 }, uv: { array: pick(T, 2, 2), itemSize: 2 }, extraUv: [lane(0), lane(1), lane(2)], index: { array: index } }); count[name] = (count[name] ?? 0) + index.length / 3;
    }
  }
  const glass = new THREE.CircleGeometry(0.0212, 8, Math.PI / 8); glass.translate(0, 0.108, -0.050);
  out.Glass = [{ name: 'SM_Carbine_Glass', material: 'GUN_GLASS', position: glass.attributes.position, normal: glass.attributes.normal, uv: glass.attributes.uv, index: glass.index }]; count.Glass = 8;
  for (const [k, list] of Object.entries(out)) writeFileSync(join(OUT, `SM_Carbine_${k}.glb`), writeGlb(list));
  for (const k of ['Body', 'Mag', 'Bolt', 'ArmL', 'ArmR']) if (!count[k]) throw new Error(`카빈 조각이 없다: ${k}`);
  console.log(JSON.stringify({ 카빈: count }));
}

/* ---------------------------------------------------------------- 인물: 압축을 풀고 뼈대를 바르게 편다
 * 새 뼈대는 m 단위, 키는 게임 속 키, 발밑이 0, 앞이 +z, 배율 없음. 꼭짓점도 같은 자리로 옮기고 뼈의 기준 자세 = 묶은 자세로 맞춘다.
 * 그래서 언리얼이 무엇을 기준으로 읽든 결과가 같다. 동작은 언리얼에 넘기지 않고 enemy_pose.bin 에 뼈마다 적어 C++ 가 직접 읽는다 (Core/JcBody). */
{
  const cast = JSON.parse(readFileSync(join(ROOT, 'src/look/chars/cast.json'))), id = 'dokkaebi', def = cast.models[id], G = await openGltf(join(HERE, '..', 'assets', `${id}.glb`)), J = G.json, V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
  const NAMES = ['idle', 'walk', 'run', 'hit', 'fallback', 'fallfront', 'stance', 'kneel'], FPS = 30, FINGER = /Hand(Index|Middle|Ring|Pinky|Thumb)[1234]$/;
  if (JSON.stringify(J.materials).includes('KHR_texture_transform')) throw new Error('KHR_texture_transform 을 풀어야 한다'); if (J.meshes.length !== 1 || J.skins.length !== 1) throw new Error('메시와 뼈대는 하나씩이어야 한다');
  const parent = []; J.nodes.forEach((n, i) => n.children?.forEach((c) => (parent[c] = i)));
  const rest = J.nodes.map((n) => (n.matrix ? (() => { const p = new V3(), q = new Q4(), s = new V3(); new M4().fromArray(n.matrix).decompose(p, q, s); return { p, q, s }; })() : { p: new V3(...(n.translation ?? [0, 0, 0])), q: new Q4(...(n.rotation ?? [0, 0, 0, 1])), s: new V3(...(n.scale ?? [1, 1, 1])) }));
  const world = (loc) => { const W = []; const at = (i) => W[i] ??= (parent[i] === undefined ? new M4() : at(parent[i]).clone()).multiply(new M4().compose(loc[i].p, loc[i].q, loc[i].s)); J.nodes.forEach((_, i) => at(i)); return W; };
  const skin = J.skins[0], ib = G.read(skin.inverseBindMatrices), IB = skin.joints.map((_, k) => new M4().fromArray(ib, k * 16)), names = skin.joints.map((j) => J.nodes[j].name.replace(/^mixamorig:?/, '')), up = skin.joints.map((j) => skin.joints.indexOf(parent[j])), hips = skin.joints[names.indexOf('Hips')];
  if (up.some((u, k) => u >= k) || up.filter((u) => u < 0).length !== 1) throw new Error('뼈 차례가 부모부터가 아니다');
  const prim = J.meshes[0].primitives[0], A = prim.attributes, P = G.read(A.POSITION), N = G.read(A.NORMAL), JI = Uint16Array.from(G.read(A.JOINTS_0, true)), WT = G.read(A.WEIGHTS_0), idx = Uint32Array.from(G.read(prim.indices, true)), W0 = world(rest), bone0 = skin.joints.map((j, k) => W0[j].clone().multiply(IB[k]));
  for (let i = 0; i < WT.length; i += 4) { const s = WT[i] + WT[i + 1] + WT[i + 2] + WT[i + 3] || 1; for (let c = 0; c < 4; c++) WT[i + c] /= s; }
  const v = new V3(), a = new V3(); let lo = Infinity, hi = -Infinity; for (let i = 0; i < P.length / 3; i++) { let y = 0; for (let k = 0; k < 4; k++) { const w = WT[i * 4 + k]; if (w) y += a.fromArray(P, i * 3).applyMatrix4(bone0[JI[i * 4 + k]]).y * w; } lo = Math.min(lo, y); hi = Math.max(hi, y); }
  const fit = def.height / (hi - lo), front = new Q4().setFromAxisAngle(new V3(0, 1, 0), THREE.MathUtils.degToRad(def.yawDeg)); // 웹판 body.js 의 prepare 와 같은 값
  const F = new M4().compose(new V3(0, -lo * fit, 0), front, new V3(fit, fit, fit)); // 원래 세계 → 새 세계
  /* 묶은 자세: 꼭짓점이 놓인 자리에서 뼈마다 배율만 뺀다. 새 꼭짓점 = F × 원래 꼭짓점 */
  const rigid = (m) => { const p = new V3(), q = new Q4(), s = new V3(); m.decompose(p, q, s); return new M4().compose(p, q.normalize(), new V3(1, 1, 1)); };
  const bind = IB.map((m) => rigid(F.clone().multiply(m.clone().invert()))), unbind = bind.map((m) => m.clone().invert()), Fi = F.clone().invert();
  const pos = new Float32Array(P.length), nrm = new Float32Array(N.length); for (let i = 0; i < P.length; i += 3) { a.fromArray(P, i).applyMatrix4(F).toArray(pos, i); a.fromArray(N, i).applyQuaternion(front).normalize().toArray(nrm, i); }
  /** 그 순간 새 뼈의 세계 자리. 꼭짓점에 먹는 변형이 원본과 같도록 잡는다 */
  const poseOf = (loc) => { const W = world(loc); return skin.joints.map((j, k) => rigid(F.clone().multiply(W[j]).multiply(IB[k]).multiply(Fi).multiply(bind[k]))); };
  const localOf = (W) => W.map((m, k) => (up[k] < 0 ? m.clone() : W[up[k]].clone().invert().multiply(m)));

  /* 동작을 30 fps 로 적는다. 손가락은 총을 쥔 모양으로 굳힌다 (웹판과 같은 각도) */
  const tracks = J.animations.map((an) => an.channels.filter((c) => c.target.path !== 'scale').map((c) => { const s = an.samplers[c.sampler], how = s.interpolation ?? 'LINEAR'; if (how === 'CUBICSPLINE') throw new Error('다루지 않는 보간'); return { node: c.target.node, rot: c.target.path === 'rotation', hold: how === 'STEP', t: G.read(s.input), o: G.read(s.output) }; }));
  const at = (tr, t) => { const loc = rest.map((r) => ({ p: r.p.clone(), q: r.q.clone(), s: r.s })); for (const x of tr) { const n = x.t.length - 1; let i = 0; while (i < n && x.t[i + 1] <= t + 1e-6) i++; const j = Math.min(i + 1, n), k = j === i || x.hold ? 0 : THREE.MathUtils.clamp((t - x.t[i]) / (x.t[j] - x.t[i]), 0, 1); if (x.rot) loc[x.node].q.fromArray(x.o, i * 4).slerp(new Q4().fromArray(x.o, j * 4), k); else loc[x.node].p.fromArray(x.o, i * 3).lerp(new V3().fromArray(x.o, j * 3), k); } return loc; };
  const sample = (tr) => { const T = Math.max(...tr.map((x) => x.t[x.t.length - 1])), n = Math.round(T * FPS) + 1; let off = 0; for (const x of tr) for (const t of x.t) off = Math.max(off, Math.abs(t * FPS - Math.round(t * FPS))); return { T, n, off, frames: Array.from({ length: n }, (_, f) => localOf(poseOf(at(tr, Math.min(f / FPS, T))))) }; };
  const clips = Object.fromEntries(tracks.map((tr, i) => [NAMES[i], sample(tr)])), h = names.indexOf('Hips'), mean = new V3(), p1 = new V3(), q1 = new Q4(), s1 = new V3(); for (const f of clips.stance.frames) mean.add(p1.setFromMatrixPosition(f[h])); mean.divideScalar(clips.stance.n);
  const speed = {}; for (const k of ['walk', 'run']) { // 앞으로 나간 만큼을 고르게 빼서 제자리 걸음으로 만든다
    const c = clips[k], H = c.frames.map((f) => new V3().setFromMatrixPosition(f[h])), go = H[c.n - 1].clone().sub(H[0]).setY(0), m = new V3(); H.forEach((p, i) => { p.addScaledVector(go, -i / (c.n - 1)); m.add(p); }); m.divideScalar(c.n); H.forEach((p, i) => { p.x += mean.x - m.x; p.z += mean.z - m.z; c.frames[i][h].setPosition(p); }); speed[k] = go.length() / c.T; }
  const curl = names.map((n) => { if (!FINGER.test(n)) return null; const deg = n.startsWith('Left') ? 42 : 58; return new Q4().setFromAxisAngle(new V3(1, 0, 0), THREE.MathUtils.degToRad(n.includes('Thumb') ? deg * 0.35 : deg)); }), still = localOf(poseOf(rest));
  const head = Buffer.alloc(16), parts = [head]; head.write('JCP1', 0, 'ascii'); head.writeUInt32LE(names.length, 4); head.writeUInt32LE(NAMES.length, 8); head.writeFloatLE(FPS, 12); let shift = 0;
  const seven = (m) => { m.decompose(p1, q1, s1); return [p1.x, p1.y, p1.z, q1.x, q1.y, q1.z, q1.w]; }; names.forEach((n, k) => { const b = Buffer.alloc(36); b.write(n, 0, 32, 'ascii'); b.writeInt32LE(up[k], 32); parts.push(b, Buffer.from(Float32Array.from(seven(bind[k])).buffer)); });
  for (const n of NAMES) { const c = clips[n], b = Buffer.alloc(24), f = new Float32Array(c.n * names.length * 7); b.write(n, 0, 12, 'ascii'); b.writeUInt32LE(c.n, 12); b.writeFloatLE(c.T, 16); b.writeFloatLE(speed[n] ?? 0, 20); c.frames.forEach((L, i) => L.forEach((m, k) => { const r = seven(curl[k] ? still[k] : m); if (curl[k]) { q1.fromArray(r, 3).multiply(curl[k]); r.splice(3, 4, q1.x, q1.y, q1.z, q1.w); } f.set(r, (i * names.length + k) * 7); })); parts.push(b, Buffer.from(f.buffer)); shift = Math.max(shift, c.off); }
  writeFileSync(join(OUT, 'enemy_pose.bin'), Buffer.concat(parts));

  /* 언리얼이 읽을 인물 파일 (자세 하나, 동작 없음) */
  const json = { asset: { version: '2.0', generator: 'joseon-cqb' }, scene: 0, scenes: [{ nodes: [0, names.length] }], nodes: [], accessors: [], bufferViews: [], buffers: [], images: [], textures: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], materials: [], meshes: [], skins: [] }, chunks = []; let off = 0;
  const put = (b, target) => { const w = json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }) - 1, pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return w; };
  const acc = (x, type, comp, target, extra = {}) => json.accessors.push({ bufferView: put(Buffer.from(x.buffer, x.byteOffset, x.byteLength), target), componentType: comp, count: x.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], type, ...extra }) - 1;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; pos.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
  for (const m of J.materials) { const slot = (t) => { const { bytes, mime } = G.image(J.textures[t.index].source); json.textures.push({ sampler: 0, source: json.images.push({ mimeType: mime, bufferView: put(bytes) }) - 1 }); return { index: json.textures.length - 1 }; }; json.materials.push({ name: 'M_Enemy', normalTexture: slot(m.normalTexture), pbrMetallicRoughness: { baseColorTexture: slot(m.pbrMetallicRoughness.baseColorTexture), metallicRoughnessTexture: slot(m.pbrMetallicRoughness.metallicRoughnessTexture) } }); }
  localOf(bind).forEach((m, k) => { const r = seven(m), kids = up.flatMap((u, i) => (u === k ? [i] : [])); json.nodes.push({ name: names[k], translation: r.slice(0, 3), rotation: r.slice(3), ...(kids.length ? { children: kids } : {}) }); }); json.nodes.push({ name: 'SK_Enemy', mesh: 0, skin: 0 });
  json.skins.push({ joints: names.map((_, k) => k), skeleton: 0, inverseBindMatrices: acc(Float32Array.from(unbind.flatMap((m) => m.toArray())), 'MAT4', 5126) });
  json.meshes.push({ name: 'SK_Enemy', primitives: [{ material: 0, indices: acc(idx, 'SCALAR', 5125, 34963), attributes: { POSITION: acc(pos, 'VEC3', 5126, 34962, { min, max }), NORMAL: acc(nrm, 'VEC3', 5126, 34962), TEXCOORD_0: acc(G.read(A.TEXCOORD_0), 'VEC2', 5126, 34962), JOINTS_0: acc(JI, 'VEC4', 5123, 34962), WEIGHTS_0: acc(WT, 'VEC4', 5126, 34962) } }] });
  json.buffers.push({ byteLength: off }); const glb = pack(json, Buffer.concat(chunks)); writeFileSync(join(OUT, 'SK_Enemy.glb'), glb);
  const { play } = def, { damage, zone } = cast.rules, cm = (r) => r.map((x) => x * 100);
  writeFileSync(join(OUT, 'enemy.json'), JSON.stringify({ height: def.height, tall: play.tall, health: play.health, walk: play.walk, sprint: play.sprint, crouch: play.crouch, radius: play.radius, armScale: play.armScale ?? 1, toPlayer: cast.rules.toPlayer, aim: cast.rules.aim, damage, zone, carbine: cast.arms.carbine, bones: names.length, min: cm([min[0], min[2], min[1]]), max: cm([max[0], max[2], max[1]]) }, null, 1));

  /* 확인: 편 뼈대로 움직인 꼭짓점이 원본과 같은가 (동작마다 세 순간, 꼭짓점 400개) */
  let worst = 0; const step = Math.floor(P.length / 3 / 400); for (const [i, n] of NAMES.entries()) { if (n === 'walk' || n === 'run') continue; for (const f of [0, clips[n].n >> 1, clips[n].n - 1]) {
    const loc = at(tracks[i], Math.min(f / FPS, clips[n].T));
    const W = world(loc), L = clips[n].frames[f], B = []; L.forEach((m, k) => (B[k] = up[k] < 0 ? m.clone() : B[up[k]].clone().multiply(m)));
    for (let q = 0; q < P.length / 3; q += step) { const x = new V3(), y = new V3(); for (let k = 0; k < 4; k++) { const w = WT[q * 4 + k], b = JI[q * 4 + k]; if (!w) continue; x.addScaledVector(a.fromArray(P, q * 3).applyMatrix4(IB[b]).applyMatrix4(W[skin.joints[b]]).applyMatrix4(F), w); y.addScaledVector(v.fromArray(pos, q * 3).applyMatrix4(unbind[b]).applyMatrix4(B[b]), w); } worst = Math.max(worst, x.distanceTo(y)); }
  } }
  if (worst > 0.002) throw new Error(`뼈대를 편 뒤 살갗이 ${(worst * 1000).toFixed(2)} mm 어긋난다`);
  console.log(JSON.stringify({ 인물삼각형: idx.length / 3, 뼈: names.length, MB: +(glb.length / 1048576).toFixed(1), 배율: +fit.toFixed(4), 걸음m초: speed, 프레임: Object.fromEntries(NAMES.map((n) => [n, clips[n].n])), 키시각어긋남: +shift.toFixed(4), 살갗어긋남mm: +(worst * 1000).toFixed(4) }));
}
/* 맞는 소리 네 가지: 웹판에는 파일이 없어 여기서 합성한다. [이름, 길이 s, 울림 [Hz, 감쇠 s, 크기]…, 잡음 [밝기, 감쇠 s, 크기]] */
copyFileSync(join(ROOT, 'docs/audio-listen/step_WOOD_PLANK__OPEN.wav'), join(OUT, 'step.wav'));
for (const [name, len, tones, [bright, fade, loud]] of [['hit_wood', 0.22, [[310, 0.035, 0.7], [740, 0.018, 0.4], [1310, 0.010, 0.25]], [0.35, 0.020, 0.8]], ['hit_stone', 0.24, [[2100, 0.008, 0.4], [3900, 0.006, 0.3]], [0.8, 0.030, 1]], ['hit_metal', 0.5, [[1870, 0.16, 0.5], [3120, 0.10, 0.35], [5230, 0.06, 0.25]], [0.9, 0.008, 0.6]], ['hit_soft', 0.2, [[140, 0.03, 0.8]], [0.12, 0.030, 1]]]) {
  const rate = 48000, n = Math.round(len * rate), b = Buffer.alloc(44 + n * 2); let seed = 7, low = 0; const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / rate; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; low += bright * ((seed / 2147483648 - 1) - low); x[i] = low * loud * Math.exp(-t / fade) + tones.reduce((a, [hz, d, g]) => a + g * Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / d), 0); }
  const top = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round((v / top) * 0.7 * 32767), 44 + i * 2)); writeFileSync(join(OUT, `${name}.wav`), b);
}
for (const f of ['carbine_0', 'carbine_1']) copyFileSync(join(ROOT, 'src/audio/assets/gun', `${f}.wav`), join(OUT, `${f}.wav`));
