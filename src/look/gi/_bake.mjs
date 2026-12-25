/**
 * src/look/gi/_bake.mjs: 마당의 간접광을 구워 3차원 격자에 담는다 (look/trial1). 게임은 결과(<때>.bin)만 읽는다.
 *   node src/look/gi/_bake.mjs [day,night] [지도]   지도를 주면 <지도>_<때>.bin (maps.js 의 load 모듈)
 *
 * 격자점마다 사방으로 광선을 쏘아 하늘빛, 볕 든 면이 되쏘는 빛, 등불(가림 포함)을 모은다. 되쏘기는 앞 회차의 격자를
 * 읽어 여러 번 돌린다. 저장: 색마다 평균 복사휘도 R0 와 1차 모멘트 R1(xyz), 반정밀도. 셰이더(look/gi.js)가 방향별 조도로 푼다.
 * 광선은 물리 엔진의 BVH(콜라이더)를 쓴다. 소품과 소나무는 콜라이더가 없어 그늘을 만들지 않는다.
 * 난수 없음: 방향은 피보나치 구, 결과는 스레드 수와 무관하다.
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import * as THREE from 'three';
import { TRIAL1 } from '../trial1.js';
import { GRID, probePos } from './grid.js';
import { MAPS } from '../maps.js';

const DIRS = 128, ROUNDS = 4, FAR = 160;
const { nx, ny, nz } = GRID, N = nx * ny * nz;

function skyTable(manifest, cfg, sun, photoSkyLight) { // photo-dome.js 의 하늘과 같은 식
  const m = manifest.skies[cfg.file], T = m.table, lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const lifted = T.map((c) => { const l = Math.max(lum(c), 1e-4), k = l ** cfg.lift / l; return c.map((v) => v * k); });
  let E = 0;
  for (let y = 0; y < 6; y++) { const a = (Math.PI / 2) * (1 - (y + 0.5) / 6), w = Math.sin(a) * Math.cos(a) * (Math.PI / 12) * (Math.PI / 12); for (let x = 0; x < 24; x++) E += w * lum(lifted[y * 24 + x]); }
  const g = photoSkyLight(sun, cfg).sky / E, t = cfg.tint ?? [1, 1, 1], az0 = THREE.MathUtils.degToRad(sun.azim);
  const L = lifted.map((c) => c.map((v, i) => v * g * t[i]));
  return (d) => {
    const u = ((m.sunU + (Math.atan2(d[0], -d[2]) - az0) / (2 * Math.PI)) % 1 + 1) % 1, v = Math.min(5, Math.floor((1 - Math.asin(Math.min(d[1], 1)) / (Math.PI / 2)) * 6));
    return L[v * 24 + Math.min(23, Math.floor(u * 24))];
  };
}

if (!isMainThread) {
  const { mood, mapId, lo, hi, vol, prev, ok, lamps } = workerData;
  const { PhysicsWorld, MASK } = await import('../../physics/index.js');
  const { buildWorld } = mapId ? await MAPS[mapId].load() : await import('../../world/level.js');
  const { SURFACES } = await import('../../core/surfaces.js');
  const { photoSkyLight } = await import('../../sky/photo-dome.js');
  const manifest = (await import('../../materials/photo/manifest.js')).default;
  const physics = new PhysicsWorld(); buildWorld(new THREE.Scene(), physics); physics.build();
  const cfg = TRIAL1.moods[mood], sky = skyTable(manifest, cfg.sky, cfg.sun, photoSkyLight);
  // 표면 태그 → 확산 반사율 (룩의 목표색). 목록에 없는 것은 회색 0.3
  const alb = Object.keys(SURFACES).map((k) => {
    const p = TRIAL1.materials[k]?.photo; if (!p) return k === 'HANJI' ? [0.6, 0.57, 0.5] : k === 'DANCHEONG' ? [0.14, 0.13, 0.09] : [0.3, 0.29, 0.27];
    const c = p.tint, l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], wet = cfg.wet && k === 'PACKED_DIRT' ? 0.5 : 1;
    return c.map((v) => (v / l) * p.lum * wet);
  });
  const e = THREE.MathUtils.degToRad(cfg.sun.elev), a = THREE.MathUtils.degToRad(cfg.sun.azim), S = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  const sunE = cfg.sunColor.map((v) => v * cfg.sun.intensity);
  const dirs = Array.from({ length: DIRS }, (_, i) => { const y = 1 - (2 * i + 1) / DIRS, r = Math.sqrt(1 - y * y), f = i * 2.399963229728653; return [r * Math.cos(f), y, r * Math.sin(f)]; });
  const n = hi - lo, T = new Float32Array(n * DIRS), Q = new Uint8Array(n * DIRS), NR = new Int8Array(n * DIRS * 3), SUN = new Float32Array(n * DIRS), LAMP = new Float64Array(n * 12);
  const mask = MASK.BULLET, PAPER = Object.keys(SURFACES).indexOf('HANJI'), THRU = 0.38; // 창호지: 뒤에 든 빛의 일부가 비쳐 나온다
  for (let i = 0; i < n; i++) {
    const p = probePos(lo + i); let back = 0, far = 0;
    for (let k = 0; k < DIRS; k++) {
      const d = dirs[k], h = physics.raycast(p[0], p[1], p[2], d[0], d[1], d[2], FAR, mask), j = i * DIRS + k;
      if (!h || !h.hit) { T[j] = -1; far = FAR; continue; }
      far = Math.max(far, h.t);
      if (!h.frontFace) back++;
      T[j] = h.t; Q[j] = h.surface; NR[j * 3] = Math.round(h.nx * 127); NR[j * 3 + 1] = Math.round(h.ny * 127); NR[j * 3 + 2] = Math.round(h.nz * 127);
      const c = h.nx * S[0] + h.ny * S[1] + h.nz * S[2];
      if (c > 0 || h.surface === PAPER) { const g = c > 0 ? 0.01 : -0.12, x = p[0] + d[0] * h.t + h.nx * g, y = p[1] + d[1] * h.t + h.ny * g, z = p[2] + d[2] * h.t + h.nz * g; const s = physics.raycast(x, y, z, S[0], S[1], S[2], FAR, mask); if (!s || !s.hit) SUN[j] = c; }
    }
    ok[lo + i] = back > DIRS * 0.2 || (mapId && !cfg.lamp.lit && far < 4.6) ? 0 : 1; // 닫힌 방 안의 어둠이 처마 밑 벽으로 새지 않게 낮에는 막힌 점으로 본다
    for (const L of lamps) {
      const v = [L.p[0] - p[0], L.p[1] - p[1], L.p[2] - p[2]], d2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; if (d2 > 28 * 28) continue;
      const d = Math.sqrt(d2) || 1e-3; const s = physics.raycast(p[0], p[1], p[2], v[0] / d, v[1] / d, v[2] / d, Math.max(d - 0.45, 0.01), mask); if (s && s.hit) continue;
      const r0 = L.i / (4 * Math.PI * Math.max(d2, 0.25)); for (let c = 0; c < 3; c++) { LAMP[i * 12 + c * 4] += r0 * L.c[c]; for (let q = 0; q < 3; q++) LAMP[i * 12 + c * 4 + 1 + q] += r0 * L.c[c] * v[q] / d; }
    }
  }
  const { sampleIrradiance } = await import('./grid.js');
  parentPort.postMessage('traced');
  parentPort.on('message', (round) => {
    const E = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const p = probePos(lo + i), out = new Float64Array(12);
      for (let k = 0; k < DIRS; k++) {
        const d = dirs[k], j = i * DIRS + k; let L;
        if (T[j] < 0) L = d[1] > 0 ? sky(d) : [0, 0, 0];
        else {
          const m = [NR[j * 3] / 127, NR[j * 3 + 1] / 127, NR[j * 3 + 2] / 127], q = alb[Q[j]] ?? [0.3, 0.3, 0.3];
          if (round > 0) sampleIrradiance(prev, p[0] + d[0] * T[j] + m[0] * 0.45, p[1] + d[1] * T[j] + m[1] * 0.45, p[2] + d[2] * T[j] + m[2] * 0.45, m, E); else E.fill(0);
          L = q.map((v, c) => (v / Math.PI) * (sunE[c] * Math.max(SUN[j], 0) + E[c]));
          if (Q[j] === PAPER) { if (round > 0) sampleIrradiance(prev, p[0] + d[0] * T[j] - m[0] * 0.55, p[1] + d[1] * T[j] - m[1] * 0.55, p[2] + d[2] * T[j] - m[2] * 0.55, m.map((v) => -v), E); L = L.map((v, c) => v + (THRU / Math.PI) * q[c] * (sunE[c] * Math.max(-SUN[j], 0) + E[c])); }
        }
        for (let c = 0; c < 3; c++) { const l = L[c] / DIRS; out[c * 4] += l; out[c * 4 + 1] += l * d[0]; out[c * 4 + 2] += l * d[1]; out[c * 4 + 3] += l * d[2]; }
      }
      for (let c = 0; c < 12; c++) vol[(lo + i) * 12 + c] = out[c] + LAMP[i * 12 + c];
    }
    parentPort.postMessage('round');
  });
} else {
  const moods = (process.argv[2] ?? 'day,night').split(',');
  const mapId = process.argv[3] ?? null, { buildProps } = await import('../props.js'), { PhysicsWorld } = await import('../../physics/index.js');
  const world = mapId ? (await MAPS[mapId].load()).buildWorld(new THREE.Scene(), new PhysicsWorld()) : null, { lanterns, fires } = world?.props ?? buildProps(new Proxy({}, { get: () => new THREE.MeshBasicMaterial() }));
  for (const mood of moods) {
    const t0 = Date.now(), lp = TRIAL1.moods[mood].lamp, lamps = [];
    if (lp.lit) {
      for (const p of lanterns) lamps.push({ p: p.toArray(), i: lp.candela, c: lp.color });
      for (const p of fires) lamps.push({ p: [p.x, p.y + 0.35, p.z], i: lp.fire, c: lp.fireColor });
      for (const r of world?.rooms ?? []) if (r.i) lamps.push({ p: r.p.toArray(), i: lp.candela * r.i, c: lp.color }); // 방과 부엌, 가게의 등잔
      if (!world) for (const x of [-5, 5]) lamps.push({ p: [x, 2.35, 40], i: lp.candela * 1.5, c: lp.color }); // 문 앞 장명등
      if (!world) for (const [x, z] of [[-4, -21.5], [4, -21.5], [0, -26], [-27, -10], [27, -10]]) lamps.push({ p: [x, 2.9, z], i: lp.candela * 1.6, c: lp.color }); // 방 안 등잔: 창호지가 환해진다
    }
    const vol = new Float32Array(new SharedArrayBuffer(N * 48)), prev = new Float32Array(new SharedArrayBuffer(N * 48)), ok = new Uint8Array(new SharedArrayBuffer(N));
    const W = availableParallelism(), ws = Array.from({ length: W }, (_, i) => new Worker(new URL(import.meta.url), { workerData: { mood, mapId, lo: Math.floor((N * i) / W), hi: Math.floor((N * (i + 1)) / W), vol, prev, ok, lamps } }));
    const all = () => Promise.all(ws.map((w) => new Promise((r, j) => { w.once('message', r); w.once('error', j); })));
    await all();
    for (let r = 0; r < ROUNDS; r++) {
      const done = all(); ws.forEach((w) => w.postMessage(r)); await done;
      // 벽 속의 점은 이웃의 성한 값으로 메운다
      const good = Uint8Array.from(ok);
      for (let it = 0; it < 3; it++) { const g2 = Uint8Array.from(good); for (let i = 0; i < N; i++) if (!good[i]) {
        const x = i % nx, z = Math.floor(i / nx) % nz, y = Math.floor(i / (nx * nz)), acc = new Float64Array(12); let c = 0;
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const a = x + dx, b = y + dy, e = z + dz; if (a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) continue; const k = b * nx * nz + e * nx + a; if (!good[k]) continue; c++; for (let q = 0; q < 12; q++) acc[q] += vol[k * 12 + q]; }
        if (c) { for (let q = 0; q < 12; q++) vol[i * 12 + q] = acc[q] / c; g2[i] = 1; }
      } good.set(g2); }
      prev.set(vol);
    }
    ws.forEach((w) => w.terminate());
    const H = new Uint16Array(N * 12); // 색 셋: 앞에서부터 R 격자, G 격자, B 격자
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) H[(c * N + i) * 4 + q] = THREE.DataUtils.toHalfFloat(vol[i * 12 + c * 4 + q]);
    writeFileSync(new URL(`./${mapId ? `${MAPS[mapId].gi}` : ''}${mood}.bin`, import.meta.url), new Uint8Array(H.buffer));
    const at = (x, y, z, m) => { const E = [0, 0, 0]; S2(vol, x, y, z, m, E); return E.map((v) => +v.toFixed(3)); };
    const { sampleIrradiance: S2 } = await import('./grid.js');
    console.log(mood, `${N}점 × ${DIRS}`, `${((Date.now() - t0) / 1000).toFixed(1)}s`, `${(H.byteLength / 1e6).toFixed(2)}MB`, `막힌 점 ${N - ok.reduce((a, b) => a + b, 0)}`,
      '\n  조도: 마당↑', at(7, 0.6, 8, [0, 1, 0]), '처마밑↑', at(3, 1.6, -17.6, [0, 1, 0]), '처마밑↓', at(3, 4.2, -18.4, [0, -1, 0]), '대청↑', at(0, 1.6, -24, [0, 1, 0]), '하늘↑', at(0, 9, 10, [0, 1, 0]));
  }
}
