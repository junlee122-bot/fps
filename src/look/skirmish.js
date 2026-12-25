/**
 * src/look/skirmish.js: 여덟 인물의 4 대 4 싸움 (look/trial1). 판단, 이동, 사격, 피해, 판(라운드).
 *
 * 인물도 플레이어와 같은 총을 쓴다: 각자 FireControl 을 하나씩 들고 같은 탄도, 같은 관통, 같은 이벤트로 쏜다. 얇은 벽 너머로 쏘고, 벽 너머에서 맞는다.
 * 탄은 body.js 의 캡슐에 맞는다. 피해 = 총마다의 기본값 × 맞은 자리 × 남은 에너지 비율이라서 벽을 뚫고 온 탄은 덜 아프다.
 * 아군 사격 있음, 체력 회복 없음, 시간이 다 되면 지키는 쪽이 이긴다(계약 4-4). 숫자는 chars/cast.json 의 rules 와 play 에만 적는다. 시험용 값이고 계약 수치가 아니다.
 *
 * 난수는 이름 붙은 흐름만 쓰고 시간은 시뮬레이션 시간만 쓴다. 이름으로 인물을 가르지 않는다.
 */
import * as THREE from 'three';
import { bus } from '../core/events.js';
import { rngStream } from '../core/rng.js';
import { FireControl } from '../weapons/firecontrol.js';
import { penetrate } from '../weapons/ballistics.js';
import { buildBody } from './body.js';
import { buildNav, propCells } from './nav.js';
import { armProto } from './chars.js';

const { clamp, degToRad: rad } = THREE.MathUtils, V = () => new THREE.Vector3(), rnd = () => rngStream('look:skirmish')(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const pick = (a) => a[Math.floor(rnd() * a.length)], GRAVITY = 20.6, THINK = 0.125, POSE = 1 / 30;

/** 레이가 캡슐에 들고 나는 거리. 빗나가면 null */
function rayCapsule(ox, oy, oz, dx, dy, dz, s) {
  const bx = s.q.x - s.p.x, by = s.q.y - s.p.y, bz = s.q.z - s.p.z, L2 = bx * bx + by * by + bz * bz; let t0 = Infinity, t1 = -Infinity;
  const ball = (cx, cy, cz) => { const mx = ox - cx, my = oy - cy, mz = oz - cz, b = mx * dx + my * dy + mz * dz, h = b * b - (mx * mx + my * my + mz * mz - s.r * s.r); if (h < 0) return; const q = Math.sqrt(h); t0 = Math.min(t0, -b - q); t1 = Math.max(t1, -b + q); };
  ball(s.p.x, s.p.y, s.p.z); if (L2 > 1e-8) {
    ball(s.q.x, s.q.y, s.q.z); const mx = ox - s.p.x, my = oy - s.p.y, mz = oz - s.p.z, bd = bx * dx + by * dy + bz * dz, bm = bx * mx + by * my + bz * mz, a = L2 - bd * bd;
    if (a > 1e-9) { const b = L2 * (mx * dx + my * dy + mz * dz) - bm * bd, c = L2 * (mx * mx + my * my + mz * mz - s.r * s.r) - bm * bm, h = b * b - a * c; if (h >= 0) for (const t of [(-b - Math.sqrt(h)) / a, (-b + Math.sqrt(h)) / a]) { const y = bm + t * bd; if (y > 0 && y < L2) { t0 = Math.min(t0, t); t1 = Math.max(t1, t); } } }
  }
  return t1 > t0 && t0 > 0 ? [t0, t1] : null;
}

export function buildSkirmish({ look, clone, gunMats, physics, player, playerFire, input, viewmodel, collectChain, map, live, propRoot = null }) {
  const { arms, models, rules } = look.chars, S = physics.static, group = new THREE.Group(), rack = { gun: look.gun, gunMats }; group.name = 'look_skirmish';
  const hit = (ox, oy, oz, dx, dy, dz, d) => physics.raycast(ox, oy, oz, dx, dy, dz, d);
  /** 소품 삼각형 돌기. 풀, 줄, 천은 지나갈 수 있다 */
  const SOFT = /foliage|grass|weed|leaf|rope|banner|hem|cloth|halo|flame|lamp|lantern/i, props = !propRoot ? null : propCells((tri) => {
    propRoot.updateMatrixWorld(true); const m = new THREE.Matrix4(), P = [V(), V(), V()];
    propRoot.traverse((o) => { if (!o.isMesh || !o.visible || SOFT.test(o.name) || SOFT.test(o.material.name ?? '') || o.parent?.name === 'look_foliage') return; const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld); for (let i = 0; i < n; i += 3) { for (let q = 0; q < 3; q++) P[q].fromBufferAttribute(p, ix ? ix.getX(i + q) : i + q).applyMatrix4(m); tri(P[0].x, P[0].y, P[0].z, P[1].x, P[1].y, P[1].z, P[2].x, P[2].y, P[2].z); } } });
  });
  const nav = buildNav({ top: map.top, solid: props?.hits, raycast: (x, y, z) => { const h = hit(x, y, z, 0, -1, 0, y + 1); return h && Math.abs(h.ny) > 0.7 ? h.py : null; }, overlap: (x, y0, y1, z, r) => S.overlapCapsule(x, y0, z, x, y1, z, r, 1, 0) > 0, from: Object.values(map.spawn).map((s) => s.at) });
  const clear = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz); return d < 0.05 || !physics.raycastAny(a.x, a.y, a.z, dx / d, dy / d, dz / d, d - 0.05); };

  /* ---------------------------------------------------------------- 자리 고르기 */
  /** 기댈 벽이 있으면서 멀리 보이는 칸. 부팅 때 한 번 고른다 */
  function posts([cx, cz, R]) {
    const near = nav.cells.map((k) => nav.point(k)).filter(([x, , z]) => Math.hypot(x - cx, z - cz) < R), step = Math.max(1, Math.floor(near.length / 360)), out = [];
    for (let i = 0; i < near.length; i += step) { const [x, y, z] = near[i]; let shut = 0, far = 0; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, h = hit(x, y + 1.05, z, Math.sin(a), 0, Math.cos(a), 26), d = h ? h.t : 26; if (d < 2.2) shut++; far = Math.max(far, d); } out.push({ at: near[i], v: (shut >= 2 && shut <= 7 ? 2 : 0) + Math.min(far, 24) / 12 + (shut > 8 ? -2 : 0) }); }
    out.sort((a, b) => b.v - a.v); const keep = []; for (const o of out) if (keep.length < 14 && keep.every((k) => Math.hypot(k[0] - o.at[0], k[2] - o.at[2]) > 5)) keep.push(o.at); return keep;
  }
  const hold = Object.fromEntries(Object.entries(map.spawn).map(([k, s]) => [k, posts(s.hold)]));

  /* ---------------------------------------------------------------- 인물 */
  const cast = Object.entries(models).filter(([, m]) => m.play), bots = cast.map(([id, def], n) => {
    const p = def.play, body = buildBody({ name: id, def, clone, arm: { object: armProto(arms[p.arm], rack).clone(true), def: arms[p.arm] }, back: (p.back ?? []).map((b) => ({ ...b, object: armProto(arms[b.arm], rack).clone(true) })) });
    group.add(body.root, body.gun); const b = { id: n, side: p.side, name: p.name, play: p, body, ctl: physics.createCharacter({ id: `look_${n}`, radius: p.radius, height: p.tall, stepHeight: 0.42, position: { x: 0, y: 0, z: 0 } }) };
    b.fire = new FireControl(collectChain, (...r) => bodyHits(b, ...r)); b.fire.currentId = p.weapon; b.fire.muzzleWorldPos = () => body.muzzle.toArray(); return b;
  });
  const you = { id: -1, name: '', side: rules.playerSide, isPlayer: true, alive: false, hp: 0, max: 100, shapes: [['head', 0.13], ['torso', 0.2], ['limb', 0.15]].map(([zone, r]) => ({ zone, r, p: V(), q: V() })), eye: V() };
  const everyone = [you, ...bots], G = { time: 0, phase: 'wait', left: 0, round: 0, score: { in: 0, out: 0 }, winner: null, feed: [], stats: { shots: 0, hits: 0, kills: 0, wallKills: 0 }, hitAt: -9, hitKill: false, hurtAt: -9, hurtFrom: null, last: null }; let shooter = null, tick = 0, poseT = 0, overT = 0, downT = 0, watch = null;

  const shapesOf = (a) => { if (!a.isPlayer) return a.body.shapes(); const c = player.controller, { x, y, z } = c.position, h = c.height, [head, torso, leg] = a.shapes; head.p.set(x, y + h - 0.16, z); head.q.copy(head.p).y += 0.05; torso.p.set(x, y + h * 0.52, z); torso.q.set(x, y + h - 0.42, z); leg.p.set(x, y + 0.16, z); leg.q.set(x, y + h * 0.5, z); return a.shapes; };
  const eyeOf = (a) => (a.isPlayer ? a.eye.set(player.controller.position.x, player.controller.position.y + player.controller.height - 0.14, player.controller.position.z) : a.body.eye), feet = (a) => (a.isPlayer ? player.controller.position : a.ctl.position), RANK = { head: 3, torso: 2, shell: 1.5, limb: 1 };

  /** FireControl 에 넣어 주는 몸 판정: 쏜 이를 뺀 모두. 몸 하나에 층 하나 */
  function bodyHits(owner, ox, oy, oz, dx, dy, dz, far) {
    const out = []; for (const a of everyone) {
      if (a === owner || !a.alive) continue; const f = feet(a), mx = f.x - ox, mz = f.z - oz, along = mx * dx + mz * dz; if (along < -1.5 || Math.abs(mx * dz - mz * dx) > 1.4 * Math.max(Math.hypot(dx, dz), 0.2) + 0.6) continue;
      let best = null; for (const s of shapesOf(a)) { const t = rayCapsule(ox, oy, oz, dx, dy, dz, s); if (!t || t[0] > far) continue; if (!best) best = { t0: t[0], t1: t[1], zone: s.zone, s }; else { best.t0 = Math.min(best.t0, t[0]); best.t1 = Math.max(best.t1, t[1]); if (RANK[s.zone] > RANK[best.zone] && !(best.zone === 'shell' && t[0] > best.t0 + 0.05)) best.zone = s.zone; } }
      if (!best) continue; const w = owner ? owner.fire.current : playerFire.current;
      out.push({ body: { id: `actor${a.id}`, isActor: true, applyImpulse() {}, onBulletHit: (E, at, dir) => hurt(a, owner ?? you, best.zone, E / w.params.energy, w.id, at, dir) }, tEnter: best.t0, tExit: best.t1, nx: -dx, ny: -dy, nz: -dz, surfaceName: 'FABRIC' });
    }
    return out;
  }

  function hurt(a, by, zone, left, weapon, at, dir) {
    if (!a.alive || G.phase !== 'live') return; let d = rules.damage[weapon] * rules.zone[zone] * left; if (a.isPlayer) d *= rules.toPlayer;
    a.hp -= d; G.stats.hits++; bus.emit('actor:damage', { slot: a.id, amount: d, zone, worldPos: at.slice(), weaponId: weapon });
    if (by === you) { G.hitAt = G.time; G.hitKill = a.hp <= 0; } if (a.isPlayer) { G.hurtAt = G.time; G.hurtFrom = [feet(by).x, feet(by).z]; }
    else { a.body.jolt(); a.pain = Math.min(a.pain + d, 80); if (by.side !== a.side) { note(a, by, 0.6); a.seen = Math.max(a.seen, 0.2); } }
    if (a.hp > 0) return; a.alive = false; a.hp = 0; G.stats.kills++; const wall = left < 0.97; if (wall) G.stats.wallKills++; G.feed.push({ by: by.name, who: a.name, bySide: by.side, side: a.side, weapon, wall, head: zone === 'head', t: G.time }); if (G.feed.length > 5) G.feed.shift(); G.last = by;
    bus.emit('actor:death', { slot: a.id, by: by.id, weaponId: weapon, worldPos: at.slice() });
    if (a.isPlayer) { downT = 0; watch = null; viewmodel.setVisible(false); return; }
    const face = a.yaw + Math.PI, front = Math.sin(face) * dir[0] + Math.cos(face) * dir[2] < 0, way = Math.atan2(dir[0], dir[2]), p = a.ctl.position, room = (s) => !physics.raycastAny(p.x, p.y + 0.5, p.z, Math.sin(way) * s, 0, Math.cos(way) * s, 1.1);
    let name = front ? 'fallback' : 'fallfront', turn = front ? way + Math.PI : way; if (!room(1) && room(-1)) { name = front ? 'fallfront' : 'fallback'; } a.body.die(turn, name); // 넘어질 자리가 막혔으면 반대로
  }

  /* ---------------------------------------------------------------- 판단 */
  const note = (b, a, fuzz) => { const f = feet(a); b.known = { a, x: f.x + (rnd() - 0.5) * fuzz * 2, y: f.y, z: f.z + (rnd() - 0.5) * fuzz * 2, t: G.time }; };
  const go = (b, to, run) => { const p = b.ctl.position; b.path = nav.path([p.x, p.y, p.z], to) ?? []; b.run = run; b.stuck = 0; b.goalT = G.time; };
  const chest = (a) => { const s = shapesOf(a); return s.find((q) => q.zone === 'torso'); };

  function look_(b) {
    let best = null, bd = 1e9; const e = b.body.eye; for (const a of everyone) {
      if (!a.alive || a.side === b.side) continue; const f = feet(a), dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz); if (d > 48) continue; const off = Math.abs(wrap(Math.atan2(-dx, -dz) - b.yaw)); if (off > rad(62) && !(d < 3) && b.target !== a) continue;
      const c = chest(a), top = a.isPlayer ? eyeOf(a) : a.body.eye, see = clear(e, c.q) || clear(e, top); if (!see) continue; const v = d + off * 6 - (b.target === a ? 6 : 0); if (v < bd) { bd = v; best = a; }
    }
    return best;
  }
  /** 위협에서 보이지 않는 가까운 칸 */
  function shelter(b, from) {
    const p = b.ctl.position, e = V().set(from.x, from.y + 1.45, from.z), s = V(); let best = null, bv = 1e9;
    for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2, r = 1.5 + rnd() * 9, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = nav.heightAt(x, z); if (y === null || clear(e, s.set(x, y + 0.95, z))) continue; const v = r + Math.max(0, 5 - Math.hypot(x - from.x, z - from.z)) * 3; if (v < bv) { bv = v; best = [x, y, z]; } }
    return best;
  }
  function think(b) {
    const w = b.fire.current, seen = look_(b), p = b.ctl.position; b.pain = Math.max(0, b.pain - 6);
    if (seen) { if (b.target !== seen) { b.target = seen; b.seen = b.known && G.time - b.known.t < 2 ? 0.12 : 0; b.track = 0; } note(b, seen, 0); b.lost = 0; } else if (b.target) { b.lost += THINK; if (b.lost > 0.35) { b.target = null; b.punch = G.time + 1.1; } }
    const low = w.ammo <= 0, d = b.known ? Math.hypot(b.known.x - p.x, b.known.z - p.z) : 99, close = b.play.weapon === 'SHOTGUN', idle = !b.path.length;
    b.wantReload = low || (!b.target && w.ammo < w.handling.magazine * 0.45 && (!b.known || G.time - b.known.t > 1.5));
    if ((low || w.reloading || b.pain > 38) && b.known && G.time - b.known.t < 4 && b.mode !== 'cover') { const c = shelter(b, b.known); b.mode = 'cover'; b.modeT = G.time; b.pain = 0; if (c) { go(b, c, true); return; } }
    if (b.mode === 'cover') { if (idle) b.crouch = 1; if (G.time - b.modeT < 2.4 || w.reloading) return; b.mode = 'roam'; b.crouch = 0; }
    if (b.target) {
      b.mode = 'fight'; if (close && d > 9) { if (idle || G.time - b.goalT > 0.9) go(b, [b.known.x, b.known.y, b.known.z], true); b.crouch = 0; return; }
      if (G.time < b.shift) return; b.shift = G.time + 0.9 + rnd() * 1.5; const roll = rnd(); if (roll < (b.play.weapon === 'DMR' ? 0.55 : 0.3)) { b.path = []; b.crouch = d > 9 ? 1 : 0; return; }
      b.crouch = 0; const side = (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() * 1.8), f = (rnd() - 0.4) * 2, ax = Math.cos(b.yaw), az = -Math.sin(b.yaw), x = p.x + ax * side - Math.sin(b.yaw) * f, z = p.z + az * side - Math.cos(b.yaw) * f, y = nav.heightAt(x, z); if (y !== null) go(b, [x, y, z], false); return;
    }
    if (b.known && G.time - b.known.t < 9) {
      if (b.mode === 'fight') { b.mode = 'hunt'; b.huntT = G.time + 0.6 + rnd() * (b.side === rules.playerSide ? 4 : 1.6); } b.crouch = 0;
      if (G.time > b.huntT && (idle || G.time - b.goalT > 2.5)) go(b, [b.known.x, b.known.y, b.known.z], d > 14); if (d < 2) b.known = null; return;
    }
    if (b.mode !== 'roam') { b.mode = 'roam'; b.path = []; b.waitT = G.time + 0.5; }
    if (b.path.length) return; const guard = b.side === rules.playerSide; if (G.time < b.waitT) { b.crouch = guard ? 1 : 0; return; }
    b.crouch = 0; const other = guard ? 'in' : rnd() < 0.8 ? 'in' : 'out', to = pick(hold[other]); if (!to) return; go(b, to, !guard || G.time - G.start < 8); b.waitT = G.time + b.path.length * 0.9 + (guard ? 7 + rnd() * 9 : 1 + rnd() * 2); b.scan = rnd() * Math.PI * 2;
  }

  /* ---------------------------------------------------------------- 움직임과 사격 */
  function act(b, dt) {
    const c = b.ctl, p = c.position, v = c.velocity, w = b.fire.current; let wx = 0, wz = 0, moving = false;
    while (b.path.length && Math.hypot(b.path[0][0] - p.x, b.path[0][2] - p.z) < 0.28) b.path.shift();
    if (b.path.length) { const dx = b.path[0][0] - p.x, dz = b.path[0][2] - p.z, d = Math.hypot(dx, dz); wx = dx / d; wz = dz / d; moving = true; }
    for (const a of everyone) if (a !== b && a.alive) { const q = feet(a), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.95 && d > 1e-3) { wx += dx / d * (0.95 - d) * 1.6; wz += dz / d * (0.95 - d) * 1.6; } }
    const sprint = moving && b.run && !b.target && !(b.known && G.time - b.known.t < 1.2), speed = b.crouch && !b.path.length ? 0 : b.crouch ? b.play.crouch : sprint ? b.play.sprint : b.target ? b.play.walk * 0.72 : b.play.walk, n = Math.hypot(wx, wz) || 1, k = 1 - Math.exp(-11 * dt), s = Math.min(n, 1) * Math.max(speed, moving ? 0 : 1.2);
    if (c.grounded) { v.x += (wx / n * s - v.x) * k; v.z += (wz / n * s - v.z) * k; if (v.y < 0) v.y = -0.5; } v.y = Math.max(v.y - GRAVITY * dt, -38); c.move(v.x * dt, v.y * dt, v.z * dt);
    if (moving) { b.stuck += dt; if (b.stuck > 0.8) { if (Math.hypot(p.x - b.wasX, p.z - b.wasZ) < 0.25) { b.path = []; b.waitT = 0; b.shift = 0; } b.stuck = 0; b.wasX = p.x; b.wasZ = p.z; } }
    const pace = Math.hypot(v.x, v.z); b.step += pace * dt; if (b.step > (sprint ? 1.7 : 1.15) && c.grounded) { b.step = 0; if (!b.crouch) bus.emit('audio:impact', { surfaceType: c.groundSurfaceName, worldPos: [p.x, p.y + 0.05, p.z], energy: sprint ? 6 : 1.2 }); } // 발소리: 바닥을 살짝 때린 소리

    // 어디를 볼까
    const e = b.body.eye; let yaw = b.yaw, pitch = 0, sharp = 5, aimed = 0; const t = b.target; b.seen += t ? dt : 0;
    if (t) {
      const c2 = chest(t), dx = c2.q.x - e.x, dy = (c2.p.y + c2.q.y) / 2 + 0.06 - e.y, dz = c2.q.z - e.z, d = Math.hypot(dx, dz); b.track += dt; aimed = 1; sharp = 9;
      const vel = t.isPlayer ? player.controller.velocity : t.ctl.velocity, shake = rad(rules.aim.first * Math.exp(-b.track / rules.aim.settle) + rules.aim.rest + Math.hypot(vel.x, vel.z) * 0.12 + pace * 0.1), q = G.time;
      yaw = Math.atan2(-dx, -dz) + shake * (Math.sin(q * 2.3 + b.id) + 0.6 * Math.sin(q * 5.1 + b.id * 3)) * 0.7; pitch = Math.atan2(dy, d) + shake * (Math.sin(q * 1.9 + b.id * 2) + 0.6 * Math.sin(q * 4.3 + b.id)) * 0.45; b.dist = d;
    } else if (b.known && G.time - b.known.t < 5) { yaw = Math.atan2(-(b.known.x - e.x), -(b.known.z - e.z)); pitch = Math.atan2(b.known.y + 1.1 - e.y, Math.hypot(b.known.x - e.x, b.known.z - e.z)); aimed = 1; sharp = 7; }
    else if (moving && pace > 0.5) { yaw = Math.atan2(-v.x, -v.z); sharp = 6; } else yaw = b.scan + Math.sin(G.time * 0.45 + b.id) * 0.8;
    const turn = clamp(wrap(yaw - b.yaw) * (1 - Math.exp(-sharp * dt)), -7 * dt, 7 * dt); b.yaw = wrap(b.yaw + turn); b.pitch += (pitch - b.pitch) * (1 - Math.exp(-sharp * dt)); b.aimed = aimed || (!sprint && b.known) ? 1 : sprint ? 0 : 0.55;

    // 방아쇠
    let pull = false; if (b.pause > 0) b.pause -= dt;
    const through = !t && b.known && G.time < b.punch && b.play.weapon !== 'SHOTGUN'; if (through && b.canPunch === undefined) b.canPunch = punch(b); if (!through) b.canPunch = undefined;
    if ((t && b.seen > b.react + (b.dist ?? 0) * 0.012) || (through && b.canPunch)) {
      const off = Math.hypot(wrap(yaw - b.yaw), pitch - b.pitch), reachable = b.play.weapon !== 'SHOTGUN' || (b.dist ?? 9) < 17;
      if (reachable && off < rad(2.4) && b.pause <= 0 && !w.reloading && w.ammo > 0 && !friendAhead(b)) { if (w.handling.auto) pull = true; else pull = !w.triggerHeld; }
    }
    if (w.update(dt, { trigger: pull, ads: aimed && !sprint, reload: b.wantReload })) {
      shooter = b; b.fire.fire({ pos: b.body.eye.toArray(), yaw: b.yaw, pitch: b.pitch }); shooter = null; b.body.recoil(); G.stats.shots++; b.pitch += w.handling.recoilPitchDeg * rad(0.35); b.yaw += (rnd() - 0.5) * rad(w.handling.recoilYawDeg);
      if (--b.burst <= 0) { const far = clamp((b.dist ?? 10) / 25, 0, 1); b.burst = w.handling.auto ? Math.round(3 + rnd() * 5 - far * 2) : 1; b.pause = w.handling.auto ? 0.28 + rnd() * 0.45 + far * 0.3 : b.play.weapon === 'DMR' ? 0.55 + rnd() * 0.5 : 0.15 + rnd() * 0.3; }
    }
    Object.assign(b.body.state, { x: p.x, y: b.y += (p.y - b.y) * (1 - Math.exp(-16 * dt)), z: p.z, yaw: b.yaw + Math.PI, pitch: b.pitch, vx: v.x, vz: v.z, crouch: b.crouch, ready: b.aimed, sprint, reload: w.reloading ? 1 - clamp(w.reloadRemainS / w.handling.reloadS, 0, 1) : -1 });
  }
  const dirOf = (b, o) => { const c = Math.cos(b.pitch); return o.set(-Math.sin(b.yaw) * c, Math.sin(b.pitch), -Math.cos(b.yaw) * c); };
  function friendAhead(b) { const e = b.body.eye, d = dirOf(b, V()), far = b.dist ?? 20; return everyone.some((a) => { if (a === b || !a.alive || a.side !== b.side) return false; const f = feet(a), mx = f.x - e.x, mz = f.z - e.z, along = mx * d.x + mz * d.z; return along > 0.3 && along < far + 1 && Math.abs(mx * d.z - mz * d.x) < 0.55; }); }
  /** 사라진 자리까지의 벽을 이 총이 뚫는가. 뚫으면 잠깐 더 쏜다 */
  function punch(b) { const e = b.body.eye, k = b.known, dx = k.x - e.x, dy = k.y + 1.1 - e.y, dz = k.z - e.z, d = Math.hypot(dx, dy, dz); if (d > 30) return false; const { layers } = collectChain(e.x, e.y, e.z, dx / d, dy / d, dz / d, d), P = b.fire.current.params, r = penetrate(P, P.energy, layers); return r.stoppedAt === null && r.residual / P.energy > 0.3; }

  /* ---------------------------------------------------------------- 판 */
  bus.on('weapon:fire', (e) => { const by = shooter ?? you; if (G.phase !== 'live') return; for (const b of bots) if (b.alive && b.side !== by.side && !b.target) { const p = b.ctl.position, d = Math.hypot(e.muzzleWorldPos[0] - p.x, e.muzzleWorldPos[2] - p.z); if (d < 38 && (!b.known || G.time - b.known.t > 1)) note(b, by, 0.8 + d * 0.12); } }); // 총소리를 듣는다
  function place(side, n) { const s = map.spawn[side], a = rad(s.faceDeg), row = Math.floor(n / 2), col = n % 2 ? 0.9 : -0.9, x = s.at[0] + Math.cos(a) * col + Math.sin(a) * row * 1.6, z = s.at[1] - Math.sin(a) * col + Math.cos(a) * row * 1.6, k = nav.nearest(x, z); return { p: nav.point(k), yaw: a }; }
  function begin() {
    const mine = bots.filter((b) => b.side === rules.playerSide), me = mine[G.round % mine.length], count = { in: 0, out: 0 }; G.round++; G.phase = 'live'; G.start = G.time; G.left = rules.roundS; G.winner = null; G.feed = []; overT = 0; watch = null; downT = 0;
    const seat = place(you.side, count[you.side]++); player.reset(); player.controller.teleport(seat.p[0], seat.p[1] + 0.05, seat.p[2]); input.override({ yaw: seat.yaw, pitch: 0 }); Object.assign(you, { was: null, alive: true, name: me.name, hp: me.play.health, max: me.play.health }); for (const w of playerFire.weapons.values()) w.reset(); playerFire.currentId = me.play.weapon; if (live) viewmodel.setVisible(true);
    for (const b of bots) {
      const out = b === me; b.body.visible(!out); b.alive = !out; if (out) { b.ctl.teleport(0, -50, 0); continue; } const { p, yaw } = place(b.side, count[b.side]++); b.ctl.teleport(p[0], p[1] + 0.03, p[2]); Object.assign(b.ctl.velocity, { x: 0, y: 0, z: 0 });
      Object.assign(b, { hp: b.play.health, yaw, pitch: 0, y: p[1], path: [], mode: 'roam', modeT: 0, waitT: G.time + rnd() * 0.8, huntT: 0, goalT: 0, shift: 0, target: null, known: null, seen: 0, lost: 0, track: 0, react: rules.aim.react[0] + rnd() * (rules.aim.react[1] - rules.aim.react[0]), crouch: 0, pain: 0, burst: 3, pause: 0, punch: 0, step: rnd(), stuck: 0, wasX: p[0], wasZ: p[2], scan: yaw, aimed: 0, run: true, dist: undefined, canPunch: undefined, thinkT: b.id * THINK / bots.length }); b.fire.current.reset();
      Object.assign(b.body.state, { x: p[0], y: p[1], z: p[2], yaw: yaw + Math.PI, pitch: 0, vx: 0, vz: 0, crouch: 0, ready: 0.55, reload: -1, sprint: false }); b.body.revive(); b.body.pose(0.02);
    }
  }
  function end(side) { G.phase = 'over'; G.winner = side; G.score[side]++; overT = 0; }

  const api = {
    group, nav, hold, bots, you, state: G, everyone, bodyHits: (...r) => (G.phase === 'live' && you.alive ? bodyHits(null, ...r) : []), tris: bots.reduce((n, b) => n + b.body.tris, 0),
    /** 쓰러졌거나 판이 멈춘 동안 플레이어의 입력을 막는다 */
    get playerHeld() { return G.phase === 'wait' || !you.alive; }, begin,
    step(dt) {
      if (live && !live()) return; if (G.phase === 'wait') begin(); G.time += dt; tick++;
      if (G.phase === 'live') { G.left -= dt; const n = { in: 0, out: 0 }; for (const a of everyone) if (a.alive) n[a.side]++; if (!n.out) end('in'); else if (!n.in) end('out'); else if (G.left <= 0) end(rules.playerSide); } else if ((overT += dt) > rules.breakS) begin();
      if (!you.alive) downT += dt; else if (props) { // 플레이어도 소품을 뚫고 지나가지 않는다. 벽을 따라 미끄러진다
        const p = player.controller.position, o = you.was; if (o && !props.hits(o.x, o.y, o.z) && props.hits(p.x, p.y, p.z)) { if (!props.hits(p.x, p.y, o.z)) p.z = o.z; else if (!props.hits(o.x, p.y, p.z)) p.x = o.x; else { p.x = o.x; p.z = o.z; } } you.was = { x: p.x, y: p.y, z: p.z };
      }
      if (tick % 2 === 0) for (const b of bots) if (b.alive) { if ((b.thinkT -= dt * 2) <= 0) { b.thinkT += THINK; think(b); } act(b, dt * 2); }
      if ((poseT += dt) >= POSE) this.pose();
    },
    pose() { if (poseT <= 0) return; for (const b of bots) if (b.body.root.visible) b.body.pose(poseT); poseT = 0; },
    /** 쓰러진 뒤의 시점: 바닥으로 내려앉았다가 살아 있는 편을 따라간다 */
    view(cam) {
      if (you.alive || G.phase === 'wait') return false; const p = player.controller.position; if (downT < 1.7) { const k = clamp(downT / 0.7, 0, 1); cam.position.set(p.x, p.y + 1.64 - 1.35 * k * k, p.z); cam.rotation.z = 0.5 * k; return false; }
      if (!watch?.alive) watch = bots.find((b) => b.alive && b.side === you.side) ?? bots.find((b) => b.alive) ?? null; if (!watch) return false; const b = watch, f = V().set(-Math.sin(b.yaw), 0, -Math.cos(b.yaw)), r = V().set(-f.z, 0, f.x), eye = V().set(b.body.state.x, b.body.state.y + 1.75, b.body.state.z), to = eye.clone().addScaledVector(f, -2.7).addScaledVector(r, 0.6), d = to.clone().sub(eye), L = d.length(); d.normalize();
      const h = hit(eye.x, eye.y, eye.z, d.x, d.y, d.z, L); cam.position.copy(eye).addScaledVector(d, h ? Math.max(h.t - 0.2, 0.2) : L); cam.rotation.set(b.pitch * 0.6 - 0.08, b.yaw, 0, 'YXZ'); return true;
    },
    get watching() { return you.alive ? null : watch?.name ?? null; },
    reset() { G.phase = 'wait'; G.time = 0; G.round = 0; G.score = { in: 0, out: 0 }; G.feed = []; G.stats = { shots: 0, hits: 0, kills: 0, wallKills: 0 }; G.hitAt = G.hurtAt = -9; tick = 0; poseT = 0; overT = 0; you.alive = false; },
  };
  return api;
}
