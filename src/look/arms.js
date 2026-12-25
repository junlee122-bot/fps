/**
 * src/look/arms.js: 1인칭 산탄총과 지정사수소총 자리에 조선식 총을 넣는다 (look/trial1). 모형은 Tripo Studio, 치수와 손 위치는 arms/arms.json.
 *
 * 자세, 반동, 탄도, 총구 위치는 weapons/ 그대로다. 손은 카빈의 두 손을 왼손과 오른손으로 갈라 총마다 옮겨 쥔다.
 * 총 좌표는 카빈과 같다: 총구 -z, 조준선 높이 y 0.108 (weapons/viewmodel.js 의 조준 자세).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const HANDS = { LEATHER: (x, y, z) => z < -0.07, CLOTH: (x) => x < 0 }; // 카빈 손 메시에서 왼쪽에 속하는 정점

export async function loadArms() {
  const base = new URL('./arms/', import.meta.url), res = await fetch(new URL('arms.json', base)); if (!res.ok) throw new Error(`arms.json ${res.status}`);
  const { rigs } = await res.json(), L = new GLTFLoader();
  await Promise.all(Object.values(rigs).map(async (d) => { d.gltf = await L.loadAsync(new URL(d.file, base).href); }));
  return rigs;
}

const matrixOf = ({ pos = [0, 0, 0], rot = [0, 0, 0], about = [0, 0, 0], scale = 1 }) => new THREE.Matrix4().makeTranslation(pos[0] + about[0], pos[1] + about[1], pos[2] + about[2])
  .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot.map(THREE.MathUtils.degToRad))))
  .multiply(new THREE.Matrix4().makeScale(scale, scale, scale)).multiply(new THREE.Matrix4().makeTranslation(-about[0], -about[1], -about[2]));

/** 압축된 좌표를 실수로 풀고 행렬을 굽는다 */
function bake(geometry, matrix) {
  const g = geometry.clone(), p = g.attributes.position, a = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).toArray(a, i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const n = g.attributes.normal, b = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) v.fromBufferAttribute(n, i).toArray(b, i * 3);
  g.setAttribute('normal', new THREE.BufferAttribute(b, 3));
  return g.applyMatrix4(matrix);
}

function hand(geometry, isLeft, left) {
  const p = geometry.attributes.position, ix = geometry.index.array, keep = [];
  for (let i = 0; i < ix.length; i += 3) if (isLeft(p.getX(ix[i]), p.getY(ix[i]), p.getZ(ix[i])) === left) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(geometry.attributes)) g.setAttribute(k, v); g.setIndex(keep); return g;
}

/** 리그 하나를 비우고 총과 두 손으로 채운다 */
export function buildArm(rig, def, gltf, gun, mats) {
  rig.clear();
  const add = (geometry, material, name) => { const m = new THREE.Mesh(geometry, material); m.name = `${rig.name}_${name}`; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; rig.add(m); return m; };
  gltf.scene.updateMatrixWorld(true); let body = null;
  gltf.scene.traverse((o) => { if (o.isMesh) { o.material.name = `${rig.name}_BODY`; body = add(bake(o.geometry, matrixOf(def).multiply(o.matrixWorld)), o.material, 'BODY'); } });
  for (const { mat, geometry } of gun) if (HANDS[mat]) for (const side of ['left', 'right']) { const m = add(hand(geometry, HANDS[mat], side === 'left'), mats[mat], `${mat}_${side}`); m.applyMatrix4(matrixOf(def[side] ?? {})); }
  return body;
}

/** 조준경 속을 비운다: 조준하면 눈에서 나간 원뿔 안의 총 조각을 그리지 않는다. CSM 패치 뒤에 부른다 */
export function hollowScope(material, { eye, near, tan }, uAds) {
  const prev = material.onBeforeCompile, uniforms = { uAds, uEye: { value: new THREE.Vector3(...eye) }, uCone: { value: new THREE.Vector2(near, tan) } };
  material.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer); Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvArm = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vArm; uniform vec3 uEye; uniform vec2 uCone; uniform float uAds;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n\t{ vec3 d = vArm - uEye; if (-d.z > uCone.x && length(d.xy) < -d.z * uCone.y * smoothstep(0.55, 0.95, uAds)) discard; }');
  };
  const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => `${key ? key() : ''}|lookscope1`;
  material.side = THREE.DoubleSide; material.needsUpdate = true;
}
