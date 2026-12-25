/**
 * src/look/chars.js: 설화 등장인물 모형 (look/trial1). Tripo Studio 로 만든 모델을 줄여 chars/ 에 둔다.
 *
 * 겉모습 확인용이다. AI, 체력, 충돌체가 없고, 실루엣 게이트를 거친 정식 배우(src/actors)와는 따로 논다.
 *
 * 누가 어디에 서는지는 chars/cast.json 에만 적는다(코드에 인물 이름을 쓰지 않는다: P4-BRIEF §3-1-B, actor-data 시험 3a).
 *   models: 파일, 키(m, 뿔·귀 끝까지. P4B-DESIGN §2-6), 모델 정면을 +z 로 돌리는 각 / places: 발 위치, 바라보는 곳 x z, 동작 시작 시각(초)
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadChars() {
  const base = new URL('./chars/', import.meta.url), res = await fetch(new URL('cast.json', base)); if (!res.ok) throw new Error(`cast.json ${res.status}`);
  const { models, places } = await res.json(), L = new GLTFLoader();
  await Promise.all(Object.values(models).map(async (m) => { m.gltf = await L.loadAsync(new URL(m.file, base).href); }));
  return { models, places };
}

export function placeChars({ models, places }, clone) {
  const group = new THREE.Group(), mixers = []; group.name = 'look_chars'; let tris = 0;
  for (const { who, at: [x, y, z], look: [tx, tz], phase: at } of places) {
    const def = models[who]; if (!def) throw new Error(`등장인물 모델 없음: ${who}`);
    const g = def.gltf, o = clone(g.scene), mixer = new THREE.AnimationMixer(o), pivot = new THREE.Group();
    if (!def.fit) { const b = new THREE.Box3().setFromObject(o, true); def.fit = def.height / (b.max.y - b.min.y); def.foot = b.min.y; }
    o.scale.multiplyScalar(def.fit); o.position.y -= def.foot * def.fit; pivot.add(o); pivot.position.set(x, y, z); pivot.rotation.y = Math.atan2(tx - x, tz - z) + THREE.MathUtils.degToRad(def.yawDeg);
    if (g.animations.length) mixer.clipAction(g.animations[0]).play();
    mixer.setTime(at); mixers.push([mixer, at, g.animations[0]?.duration ?? 1]);
    o.traverse((m) => { if (!m.isMesh) return; m.name = `look_char_${who}`; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.material.name = `CHAR_${who}`; tris += m.geometry.index.count / 3; });
    group.add(pivot);
  }
  return { group, tris, update: (t) => { for (const [m, at, d] of mixers) m.setTime((at + t) % d); } };
}
