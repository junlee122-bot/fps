/**
 * src/look/chars.js: 설화 등장인물 모형 (look/trial1). Tripo Studio 로 만든 모델을 줄여 chars/ 에 둔다.
 *
 * 겉모습 확인용이다. AI, 체력, 충돌체가 없고, 실루엣 게이트를 거친 정식 배우(src/actors)와는 따로 논다.
 *
 * 누가 어디에 서고 무엇을 드는지는 chars/cast.json 에만 적는다(코드에 인물 이름을 쓰지 않는다: P4-BRIEF §3-1-B, actor-data 시험 3a).
 *   arms:   파일과 길이(m). 길이는 가장 긴 축 기준
 *   models: 파일, 키(m, 뿔·귀 끝까지. P4B-DESIGN §2-6), 모델 정면을 +z 로 돌리는 각,
 *           hold { arm, bone, pos, rot }: 동작 첫 순간에 뼈에서 pos(m)만큼 옮기고 rot(도)만큼 돌린 자리. 축은 인물 기준(+z 앞, +y 위). 그 뒤로는 뼈를 따라간다
 *           curl { Right: 도 }: 그 손의 손가락을 굽힌다 / places: 발 위치, 바라보는 곳 x z, 동작 시작 시각(초)
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FINGER = /Hand(Index|Middle|Ring|Pinky|Thumb)[123]$/, rad = THREE.MathUtils.degToRad;

export async function loadChars(only) {
  const base = new URL('./chars/', import.meta.url), res = await fetch(new URL('cast.json', base)); if (!res.ok) throw new Error(`cast.json ${res.status}`);
  const { rules, arms, models, places } = await res.json(), L = new GLTFLoader(), used = Object.entries(models).filter(([k]) => !only || k === only).map(([, m]) => m);
  const held = new Set(used.flatMap((m) => [...(m.hold ?? []), ...(m.play?.back ?? []), { arm: m.play?.arm }]).map((h) => h.arm));
  await Promise.all([...used, ...Object.entries(arms).filter(([k, a]) => a.file && held.has(k)).map(([, a]) => a)].map(async (m) => { m.gltf = await L.loadAsync(new URL(m.file, base).href); }));
  return { rules, arms, models, places };
}

/** 무기 원형. 파일이 없는 것은 1인칭 카빈 메시에서 손만 뺀 것이다 */
export function armProto(def, { gun, gunMats }) {
  if (def.proto) return def.proto;
  const o = new THREE.Group();
  if (def.gltf) { const s = def.gltf.scene, d = new THREE.Box3().setFromObject(s, true).getSize(new THREE.Vector3()); s.scale.multiplyScalar(def.length / Math.max(d.x, d.y, d.z)); o.add(s); }
  else for (const { mat, geometry } of gun) if (mat !== 'LEATHER' && mat !== 'CLOTH') o.add(new THREE.Mesh(geometry, gunMats[mat]));
  return (def.proto = o);
}

export function placeChars({ arms, models, places }, clone, rack) {
  const group = new THREE.Group(), mixers = []; group.name = 'look_chars'; let tris = 0;
  for (const { who, at: [x, y, z], look: [tx, tz], phase: at } of places) {
    const def = models[who]; if (!def) throw new Error(`등장인물 모델 없음: ${who}`);
    const g = def.gltf, o = clone(g.scene), mixer = new THREE.AnimationMixer(o), pivot = new THREE.Group(), front = new THREE.Group(), bone = (n) => o.getObjectByName(`mixamorig${n}`) ?? o.getObjectByName(`mixamorig:${n}`);
    if (!def.fit) { const b = new THREE.Box3().setFromObject(o, true); def.fit = def.height / (b.max.y - b.min.y); def.foot = b.min.y; }
    o.scale.multiplyScalar(def.fit); o.position.y -= def.foot * def.fit; front.rotation.y = rad(def.yawDeg); front.add(o); pivot.add(front); pivot.position.set(x, y, z); pivot.rotation.y = Math.atan2(tx - x, tz - z);
    o.traverse((m) => { if (!m.isMesh) return; m.name = `look_char_${who}`; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.material.name = `CHAR_${who}`; tris += m.geometry.index.count / 3; });
    const clip = g.animations[0]?.clone(), curl = Object.entries(def.curl ?? {});
    for (const [side, deg] of curl) {
      const mine = (n) => FINGER.test(n) && n.includes(side); clip.tracks = clip.tracks.filter((t) => !mine(t.name.split('.')[0]));
      o.traverse((b) => { if (b.isBone && mine(b.name)) b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rad(b.name.includes('Thumb') ? deg * 0.4 : deg))); });
    }
    if (clip) mixer.clipAction(clip).play();
    mixer.setTime(0); group.add(pivot); pivot.updateMatrixWorld(true);
    for (const h of def.hold ?? []) {
      const w = armProto(arms[h.arm], rack).clone(true), b = bone(h.bone); if (!b) throw new Error(`${who}: 뼈 없음 ${h.bone}`);
      const p = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), turn = pivot.quaternion, to = new THREE.Matrix4().compose(new THREE.Vector3(...h.pos).applyQuaternion(turn).add(p), turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...h.rot.map(rad), 'ZYX'))), new THREE.Vector3(1, 1, 1));
      const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(b.matrixWorld).invert().multiply(to); holder.add(w); b.add(holder);
      w.traverse((m) => { if (!m.isMesh) return; m.name = `look_arm_${h.arm}`; m.castShadow = m.receiveShadow = true; tris += m.geometry.index.count / 3; });
    }
    mixer.setTime(at); mixers.push([mixer, at, clip?.duration ?? 1]);
  }
  return { group, tris, update: (t) => { for (const [m, at, d] of mixers) m.setTime((at + t) % d); } };
}
