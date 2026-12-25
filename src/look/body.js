/**
 * src/look/body.js: 움직이는 등장인물의 몸 (look/trial1). 동작 섞기, 겨누기, 두 손을 총에 붙이기, 맞는 자리.
 *
 * 다리: 걷기와 뛰기를 제자리 동작으로 바꾸어 실제 속도에 맞춰 돌린다. 몸은 겨누는 쪽, 다리는 가는 쪽을 본다(뒤로 갈 때는 거꾸로 돌린다).
 * 윗몸: 겨누는 동작 하나를 쓰고 등뼈 셋을 나눠 돌려 겨누는 쪽에 맞춘다. 총은 늘 겨누는 방향으로 어깨에 놓고, 두 팔을 두 마디 IK 로 손잡이와 총열 덮개에 붙인다.
 * 맞는 자리: 뼈에서 바로 뽑은 캡슐이다. 보이는 몸과 맞는 몸이 같다.
 *
 * 인물 이름은 쓰지 않는다. 치수와 총의 손잡이 자리는 chars/cast.json.
 */
import * as THREE from 'three';

const { clamp, smoothstep, degToRad: rad } = THREE.MathUtils, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const LOWER = /(Hips|UpLeg|Leg|Foot|ToeBase|Toe_End)$/, FINGER = /Hand(Index|Middle|Ring|Pinky|Thumb)[1234]$/;
const boneOf = (track) => track.name.slice(0, track.name.lastIndexOf('.')).replace(/^mixamorig:?/, '');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _q = Q(), _p = Q(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _n = V(), _s = V();
const worldQ = (o, out) => { o.matrixWorld.decompose(_s, out, _n); return out; };
const worldP = (o, out) => out.setFromMatrixPosition(o.matrixWorld);

/** 세계 기준 회전 R 을 뼈에 먹이고 아래 뼈까지 갱신한다 */
function turn(bone, R) { worldQ(bone.parent, _p); bone.quaternion.premultiply(_p.clone().invert().multiply(R).multiply(_p)); bone.updateMatrixWorld(true); }
function setWorldQ(bone, W) { worldQ(bone.parent, _p); bone.quaternion.copy(_p.invert().multiply(W)); bone.updateMatrixWorld(true); }

/** 두 마디 IK: 위(어깨·팔꿈치)를 돌려 끝뼈를 target 에 놓는다. pole 은 팔꿈치가 향할 쪽 */
function reach(up, low, end, target, pole) {
  const a = worldP(up, V()), b = worldP(low, V()), c = worldP(end, V()), L1 = a.distanceTo(b), L2 = b.distanceTo(c), to = target.clone().sub(a), D = clamp(to.length(), Math.abs(L1 - L2) + 1e-3, (L1 + L2) * 0.999); to.normalize();
  const side = pole.clone().addScaledVector(to, -pole.dot(to)); if (side.lengthSq() < 1e-6) return; side.normalize();
  const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0)), elbow = a.clone().addScaledVector(to, x).addScaledVector(side, h), hand = a.clone().addScaledVector(to, D);
  turn(up, _q.setFromUnitVectors(b.sub(a).normalize(), elbow.clone().sub(a).normalize()).clone());
  const b2 = worldP(low, V()), c2 = worldP(end, V()); turn(low, _q.setFromUnitVectors(c2.sub(b2).normalize(), hand.sub(b2).normalize()).clone());
}

/** -z 를 dir 로, y 를 위로 */
function facing(dir, out, roll = 0) { const z = _c.copy(dir).negate().normalize(), x = _a.crossVectors(UP, z).normalize(), y = _b.crossVectors(z, x); out.setFromRotationMatrix(_m.makeBasis(x, y, z)); return roll ? out.multiply(_q.setFromAxisAngle(_d.set(0, 0, 1), roll)) : out; }

/** 모델마다 한 번: 크기, 제자리 걸음, 위아래로 가른 동작 */
function prepare(def, clone) {
  if (def.kit) return def.kit;
  const g = def.gltf, o = clone(g.scene), box = new THREE.Box3().setFromObject(o, true), fit = def.height / (box.max.y - box.min.y), front = new THREE.Group();
  o.scale.multiplyScalar(fit); o.position.y -= box.min.y * fit; front.rotation.y = rad(def.yawDeg); front.add(o); front.updateMatrixWorld(true);
  const bones = {}; o.traverse((b) => { if (b.isBone) bones[b.name.replace(/^mixamorig:?/, '')] = b; });
  const src = Object.fromEntries(g.animations.map((a) => [a.name, a])), M = bones.Hips.parent.matrixWorld, I = M.clone().invert(), kit = { fit, foot: box.min.y * fit, clips: {}, speed: {}, length: {} }, v = V();
  const hipKeys = (clip) => clip.tracks.find((t) => boneOf(t) === 'Hips' && t.name.endsWith('position')), rest = V(); { const t = hipKeys(src.stance); for (let i = 0; i < t.times.length; i++) rest.add(v.fromArray(t.values, i * 3).applyMatrix4(M)); rest.divideScalar(t.times.length); }
  const part = (name, clip, keep) => { const c = clip.clone(); c.name = name; c.tracks = c.tracks.filter((t) => !t.name.endsWith('.scale') && !FINGER.test(boneOf(t)) && keep(boneOf(t))); return (kit.clips[name] = c); };
  for (const k of ['walk', 'run']) {
    const c = src[k].clone(), t = hipKeys(c), n = t.times.length, val = Float32Array.from(t.values), P = Array.from({ length: n }, (_, i) => V().fromArray(val, i * 3).applyMatrix4(M)), T = t.times[n - 1] - t.times[0], go = P[n - 1].clone().sub(P[0]).setY(0), mean = V();
    P.forEach((p, i) => { p.addScaledVector(go, -(t.times[i] - t.times[0]) / T); mean.add(p); }); mean.divideScalar(n);
    P.forEach((p, i) => { p.x += rest.x - mean.x; p.z += rest.z - mean.z; p.applyMatrix4(I).toArray(val, i * 3); }); t.values = val; kit.speed[k] = go.length() / T; part(k, c, (b) => LOWER.test(b));
  }
  part('stand', src.stance, (b) => LOWER.test(b)); part('kneel', src.kneel, (b) => LOWER.test(b)); part('aim', src.stance, (b) => !LOWER.test(b)); part('jolt', src.hit, (b) => !LOWER.test(b));
  part('fallback', src.fallback, () => true); part('fallfront', src.fallfront, () => true);
  for (const [k, c] of Object.entries(kit.clips)) kit.length[k] = c.duration;
  return (def.kit = kit);
}

/**
 * @param def  cast.json 의 모델 (gltf 를 읽은 것)
 * @param arm  { object, def } 든 총. def: grip, fore, mag, muzzle, butt (총 좌표, m)
 * @param back 등에 멘 것 [{ object, bone, pos, rot }]
 */
export function buildBody({ name, def, clone, arm, back = [] }) {
  const kit = prepare(def, clone), g = def.gltf, o = clone(g.scene), root = new THREE.Group(), front = new THREE.Group(), H = def.height, B = {}; root.name = `look_actor_${name}`;
  o.scale.multiplyScalar(kit.fit); o.position.y -= kit.foot; front.rotation.y = rad(def.yawDeg); front.add(o); root.add(front); let tris = 0; const meshes = [];
  o.traverse((m) => {
    if (m.isBone) B[m.name.replace(/^mixamorig:?/, '')] = m; if (!m.isMesh) return;
    m.name = `look_char_${name}`; m.material.name = `CHAR_${name}`; m.castShadow = m.receiveShadow = true; tris += m.geometry.index.count / 3; meshes.push(m);
  });
  root.updateMatrixWorld(true);
  for (const m of meshes) m.boundingSphere = new THREE.Sphere(root.localToWorld(V().set(0, H * 0.45, 0)).applyMatrix4(m.matrixWorld.clone().invert()), H * 1.15 / m.getWorldScale(V()).x); // 뼈가 움직여도 이 공 안이다
  for (const [n, b] of Object.entries(B)) if (FINGER.test(n)) { const left = n.startsWith('Left'), deg = left ? 42 : 58; b.quaternion.multiply(_q.setFromAxisAngle(_d.set(1, 0, 0), rad(n.includes('Thumb') ? deg * 0.35 : deg))); }
  const mixer = new THREE.AnimationMixer(o), act = Object.fromEntries(Object.entries(kit.clips).map(([k, c]) => { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); return [k, a]; }));
  const mix = (w, at) => { for (const k in act) { act[k].setEffectiveWeight(w[k] ?? 0); if (w[k]) act[k].time = at[k] ?? 0; } mixer.update(0); };

  // 손목이 총에 대해 놓이는 각도: 겨누는 동작의 첫 순간, 오른손에서 왼손으로 이은 선을 총 방향으로 보고 잰다
  mix({ stand: 1, aim: 1 }, {}); root.updateMatrixWorld(true);
  const line = worldP(B.LeftHand, V()).sub(worldP(B.RightHand, V())), gunQ0 = facing(line, Q()).invert(), relR = gunQ0.clone().multiply(worldQ(B.RightHand, Q())), relL = gunQ0.clone().multiply(worldQ(B.LeftHand, Q()));
  const span = ['LeftArm', 'LeftForeArm', 'LeftHand'].map((n) => worldP(B[n], V())), armLen = span[0].distanceTo(span[1]) + span[1].distanceTo(span[2]), palm = armLen * 0.17;
  for (const b of back) { const h = new THREE.Group(), q = Q().setFromEuler(new THREE.Euler(...b.rot.map(rad), 'ZYX')), at = V().set(...b.pos).add(worldP(B[b.bone], V())); h.matrixAutoUpdate = false; h.matrix.copy(B[b.bone].matrixWorld).invert().multiply(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1))); h.add(b.object); B[b.bone].add(h); }
  const gun = new THREE.Group(); gun.add(arm.object); gun.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; tris += m.geometry.index.count / 3; } }); const K = Object.fromEntries(['grip', 'fore', 'mag', 'muzzle', 'butt'].map((k) => [k, new THREE.Vector3(...arm.def[k])])), size = clamp(H / 1.72, 0.86, def.play.armScale ?? 1), [drop, push] = def.play.stock ?? [0, 0]; gun.scale.setScalar(size);

  const st = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: 0, ready: 1, reload: -1, sprint: false }; // 바깥에서 쓰는 값. yaw 0 = +z 를 본다
  let phase = 0, idle = 0, legYaw = 0, ready = 1, crouch = 0, move = 0, runMix = 0, back01 = 0, kick = 0, jolt = -1, fall = null; const muzzle = V(), aim = V(), eye = V(), hips0 = V();
  const joints = { p: V(), q: Q(), t: V() };

  function pose(dt) {
    if (fall) return falling(dt);
    const speed = Math.hypot(st.vx, st.vz); idle += dt; kick *= Math.exp(-14 * dt); if (jolt >= 0 && (jolt += dt) > 0.42) jolt = -1;
    move = damp(move, smoothstep(speed, 0.15, 0.7), 12, dt); runMix = damp(runMix, smoothstep(speed, 1.3, 2.3), 9, dt); crouch = damp(crouch, st.crouch, 9, dt); ready = damp(ready, st.ready, st.ready > ready ? 11 : 6, dt);
    let want = 0, dir = 1; if (speed > 0.3) { want = wrap(Math.atan2(st.vx, st.vz) - st.yaw); if (Math.abs(want) > rad(100)) { want = wrap(want + Math.PI); dir = -1; } want = clamp(want, rad(-75), rad(75)); }
    legYaw = damp(legYaw, want, 10, dt); const pace = kit.speed.walk * (1 - runMix) + kit.speed.run * runMix, len = kit.length.walk * (1 - runMix) + kit.length.run * runMix; phase = (phase + dir * dt * clamp(speed / pace, 0, 3.2) / len + 1) % 1;
    const m = move * (1 - crouch * 0.35), still = 1 - m, j = jolt < 0 ? 0 : 0.55 * Math.sin(Math.min(jolt / 0.42, 1) * Math.PI);
    mix({ stand: still * (1 - crouch), kneel: still * crouch, walk: m * (1 - runMix), run: m * runMix, aim: 1 - j, jolt: j }, { stand: idle % kit.length.stand, kneel: idle % kit.length.kneel, aim: idle % kit.length.aim, walk: phase * kit.length.walk, run: phase * kit.length.run, jolt: 0.18 + Math.max(jolt, 0) });
    if (m > 0.02 && crouch > 0.02) B.Hips.position.addScaledVector(hipUp, -crouch * m * H * 0.1 / kit.fit / hipScale);
    root.position.set(st.x, st.y, st.z); root.rotation.y = st.yaw + legYaw; root.updateMatrixWorld(true);

    // 등뼈를 나눠 돌려 두 손을 이은 선을 겨누는 쪽으로
    const low = 1 - ready, py = st.pitch - low * rad(st.sprint ? 24 : 34) + kick * rad(2.2), yy = st.yaw + low * rad(st.sprint ? 38 : 26); aim.set(Math.sin(yy) * Math.cos(py), Math.sin(py), Math.cos(yy) * Math.cos(py));
    const spine = [B.Spine, B.Spine1, B.Spine2], now = worldP(B.LeftHand, _e).sub(worldP(B.RightHand, _b)), yaw = clamp(wrap(st.yaw + low * rad(12) - Math.atan2(now.x, now.z)), rad(-95), rad(95)); for (const b of spine) turn(b, Q().setFromAxisAngle(UP, yaw / 3));
    const lean = clamp(st.pitch, -0.9, 0.9) * 0.6 - (st.sprint ? 0.16 : 0.05) * move, right = V().set(-Math.cos(st.yaw), 0, Math.sin(st.yaw)); for (const b of spine) turn(b, Q().setFromAxisAngle(right, lean / 3));

    // 총: 개머리판을 오른 어깨에
    const W = facing(aim, Q()), sh = worldP(B.RightArm, V()), nk = worldP(B.Neck, V()), base = nk.lerp(sh, 0.62), f = V().copy(aim).setY(0).normalize();
    base.y -= H * (0.022 + drop + 0.05 * low); base.addScaledVector(f, H * (0.045 + push + 0.05 * low)).addScaledVector(aim, -0.035 * kick);
    gun.quaternion.copy(W); gun.position.copy(base).sub(V().copy(K.butt).multiplyScalar(size).applyQuaternion(W)); let mag = 0;
    if (st.reload >= 0) { mag = Math.sin(clamp(st.reload, 0, 1) * Math.PI); const R = Q().setFromAxisAngle(right, rad(16) * mag); gun.quaternion.premultiply(R); gun.position.y -= 0.03 * mag; W.copy(gun.quaternion); }
    gun.updateMatrixWorld(true);
    const at = (k, out) => out.copy(k).applyMatrix4(gun.matrixWorld), hand = (side, rel, k, pole) => {
      const w = W.clone().multiply(rel), palmDir = V().set(0, 1, 0).applyQuaternion(w), wrist = k.addScaledVector(palmDir, -palm); reach(B[`${side}Arm`], B[`${side}ForeArm`], B[`${side}Hand`], wrist, pole); setWorldQ(B[`${side}Hand`], w); };
    const outR = V().copy(right).multiplyScalar(1).addScaledVector(UP, -0.9), outL = V().copy(right).multiplyScalar(-0.45).addScaledVector(UP, -1);
    hand('Right', relR, at(K.grip, V()), outR);
    const fore = at(K.fore, V()), ls = worldP(B.LeftArm, V()), grip = at(K.grip, V()); for (let i = 0; i < 6 && fore.distanceTo(ls) > armLen + palm * 0.6; i++) fore.lerp(grip, 0.14); // 짧은 팔은 총열 덮개 안쪽을 쥔다
    if (mag > 0) fore.lerp(at(K.mag, V()), clamp(mag * 1.4, 0, 1)); hand('Left', relL, fore, outL);
    if (low > 0.02) turn(B.Neck, Q().setFromAxisAngle(right, rad(30) * low)); // 총을 내리면 고개를 든다
    at(K.muzzle, muzzle); worldP(B.Head, eye);
  }
  const hipUp = V().copy(UP).applyQuaternion(worldQ(B.Hips.parent, Q()).invert()), hipScale = B.Hips.parent.getWorldScale(V()).x / kit.fit;

  /** 쓰러짐. 총은 손에서 떨어져 바닥에 눕는다 */
  function falling(dt) {
    fall.t += dt; const k = fall.name, T = kit.length[k], a = smoothstep(fall.t, 0, 0.16), t = Math.min(0.42 + fall.t * 1.3, T - 0.01); if (fall.done) return; if (t >= T - 0.011 && fall.rest) fall.done = true;
    mix({ stand: 1 - a, aim: 1 - a, [k]: a }, { stand: idle % kit.length.stand, aim: idle % kit.length.aim, [k]: t }); root.position.set(st.x, st.y, st.z); root.rotation.y = fall.yaw; root.updateMatrixWorld(true);
    if (!fall.rest) { fall.vy -= 9.8 * dt; gun.position.y += fall.vy * dt; gun.position.x += fall.vx * dt; gun.position.z += fall.vz * dt; const w = clamp(fall.t / 0.55, 0, 1); gun.quaternion.slerpQuaternions(fall.q0, fall.q1, w * w); if (gun.position.y <= st.y + 0.05) { gun.position.y = st.y + 0.05; gun.quaternion.copy(fall.q1); fall.rest = true; } gun.updateMatrixWorld(true); }
  }

  const seg = (n, a, b, r, zone) => ({ n, a: B[a], b: b && B[b], r: r * H, zone, p: V(), q: V() });
  const shapes = [seg('head', 'Head', 'HeadTop_End', 0.062, 'head'), seg('chest', 'Spine1', 'Neck', 0.098, 'torso'), seg('belly', 'Hips', 'Spine1', 0.092, 'torso'), ...['Left', 'Right'].flatMap((s) => [seg('arm', `${s}Arm`, `${s}ForeArm`, 0.032, 'limb'), seg('fore', `${s}ForeArm`, `${s}Hand`, 0.028, 'limb'), seg('thigh', `${s}UpLeg`, `${s}Leg`, 0.05, 'limb'), seg('shin', `${s}Leg`, `${s}Foot`, 0.036, 'limb')])];
  if (def.play.shell) shapes.push(seg('shell', 'Hips', 'Neck', def.play.shell, 'shell'));
  return {
    root, gun, meshes, tris, state: st, muzzle, aim, eye, height: H, bones: B, pose,
    /** 탄에 맞는 캡슐들 (세계 좌표). 머리는 뼈 끝이 없는 모델도 있어 위로 조금 올린 공으로 잡는다 */
    shapes() { for (const s of shapes) { worldP(s.a, s.p); if (s.b) worldP(s.b, s.q); else s.q.copy(s.p); if (s.zone === 'head') { if (s.p.distanceTo(s.q) > H * 0.11 || !s.b) s.q.copy(s.p).addScaledVector(_d.set(0, 1, 0).applyQuaternion(worldQ(s.a, _q)), H * 0.07); s.p.lerp(s.q, 0.3); } if (s.zone === 'shell') { _d.set(0, 0, -s.r * 0.72).applyQuaternion(_q.setFromAxisAngle(UP, st.yaw)); s.p.add(_d); s.q.add(_d); s.p.lerp(s.q, 0.3); } } return shapes; },
    recoil() { kick = Math.min(kick + 1, 1.6); }, jolt() { jolt = 0; },
    die(yaw, name) { const q0 = gun.quaternion.clone(), d = V().set(0, 0, -1).applyQuaternion(q0).setY(0).normalize(); fall = { t: 0, name, yaw, q0, q1: facing(d, Q(), Math.PI / 2 * 0.96), vy: 0.6, vx: -d.x * 0.4, vz: -d.z * 0.4, rest: false, done: false }; },
    revive() { fall = null; jolt = -1; kick = 0; phase = 0; legYaw = 0; ready = st.ready; crouch = st.crouch; move = runMix = 0; },
    get fallen() { return !!fall; }, visible(v) { root.visible = gun.visible = v; },
  };
}
