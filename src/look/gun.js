/**
 * src/look/gun.js: 1인칭 총과 손을 붙인다 (look/trial1). 모양은 gun/_build.mjs 가 만든 carbine.bin.
 *
 * weapons/viewmodel.js 의 자세, 반동, 표시 규칙은 그대로 쓴다. 카빈 리그의 상자들만 새 메시로 갈아 끼운다.
 * 산탄총과 지정사수소총 자리에는 arms.js 가 조선식 총을 넣는다.
 */
import * as THREE from 'three';
import info from './gun/carbine.js';
import { buildArm, hollowScope } from './arms.js';

export async function loadGun() {
  const res = await fetch(new URL('./gun/carbine.bin', import.meta.url).href);
  if (!res.ok) throw new Error(`carbine.bin ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength !== info.bytes) throw new Error(`carbine.bin 크기 불일치: ${buf.byteLength} != ${info.bytes}`);
  return info.groups.map(({ mat, vertices: n, triangles: t, off }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, off[0], n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, off[1], n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, off[2], n * 2), 2));
    g.setAttribute('aGun', new THREE.BufferAttribute(new Uint8Array(buf, off[3], n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(buf, off[4], t * 3) : new Uint16Array(buf, off[4], t * 3), 1));
    return { mat, geometry: g };
  });
}

const _m = new THREE.Matrix4(), _f = new THREE.Vector3();
/** 조준경 유리: 옅은 반사와 무한대에 맺힌 조준점(가운데 점 + 태극 고리) */
function makeGlass(look, id = 'CARBINE', r = 0.0212, z = -0.050, seg = 8) {
  const g = new THREE.CircleGeometry(r, seg, Math.PI / 8); g.translate(0, 0.108, z);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uAim: { value: new THREE.Vector2() }, uCol: { value: new THREE.Color(...(look.reticle?.color ?? [6, 1.6, 0.5])) }, uTint: { value: new THREE.Color(0.02, 0.05, 0.06) } },
    vertexShader: 'varying vec3 vP; varying vec2 vQ; void main() { vQ = position.xy - vec2(0.0, 0.108); vec4 v = modelViewMatrix * vec4(position, 1.0); vP = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vP; varying vec2 vQ; uniform vec2 uAim; uniform vec3 uCol, uTint;
      void main() {
        vec2 a = vP.xy / -vP.z - uAim; float r = length(a), w = max(fwidth(r), 1e-5);
        float dot0 = 1.0 - smoothstep(0.0030 - w, 0.0030 + w, r);
        float ring = 1.0 - smoothstep(0.0013, 0.0013 + w * 1.5, abs(r - 0.027));
        ring *= smoothstep(0.20, 0.28, abs(fract(atan(a.y, a.x) / 1.5707963 + 0.5) - 0.5)); // 네 토막 고리
        float k = clamp(dot0 + ring * 0.8, 0.0, 1.0);
        float edge = smoothstep(0.010, 0.021, length(vQ));
        gl_FragColor = vec4(uCol * k + uTint * (0.35 + edge), 0.10 + 0.10 * edge + k * 0.8);
      }`,
  });
  m.name = 'GUN_GLASS';
  const o = new THREE.Mesh(g, m); o.name = `vm_${id}_GLASS`; o.frustumCulled = false; o.renderOrder = 5;
  return o;
}

export function dressViewmodel({ look, viewmodel, camera, mats, adsOf }) {
  const rig = viewmodel.rigs.get('CARBINE');
  rig.clear();
  for (const { mat, geometry } of look.gun) {
    const m = new THREE.Mesh(geometry, mats[mat]);
    m.name = `vm_CARBINE_${mat}`; m.castShadow = false; m.receiveShadow = true;
    m.frustumCulled = false; // 눈앞 물체. 경계구가 화각 보정 전 기준이라 잘못 걸러질 수 있다
    rig.add(m);
  }
  const glasses = [makeGlass(look)], uAds = { value: 0 }, hollow = []; rig.add(glasses[0]);
  for (const [id, def] of Object.entries(look.arms)) {
    const r = viewmodel.rigs.get(id), body = buildArm(r, def, def.gltf, look.gun, mats);
    if (def.scope) { const g = makeGlass(look, id, def.scope.glassR, def.scope.glassZ, 40); g.userData.adsOnly = true; glasses.push(g); r.add(g); hollow.push([body.material, def.scope]); }
  }
  // 화각 보정: 카메라 공간 z 를 줄이면 월드 화각 그대로 총만 좁은 화각으로 본 것과 같아진다
  const squash = new THREE.Group(); squash.name = 'look_gun_fov';
  camera.remove(viewmodel.root); camera.add(squash); squash.add(viewmodel.root);
  const tan = (deg) => Math.tan(THREE.MathUtils.degToRad(deg / 2));
  return {
    finish: () => { for (const [m, scope] of hollow) hollowScope(m, scope, uAds); }, // CSM 패치 뒤에 한 번
    update: () => {
      const hip = 1 - adsOf(); uAds.value = 1 - hip;
      squash.scale.z = Math.min(1, tan(look.gunFov) / tan(Math.max(camera.fov, look.gunFov)));
      squash.position.set(...look.gunHip.map((v) => v * hip));
      squash.updateMatrixWorld(true);
      // 총구 방향(카메라 공간, 화각 보정 뒤)의 화면 기울기: 조준점은 무한대에 맺히므로 눈이 유리 어디를 보든 이 방향에 찍힌다
      viewmodel.root.updateMatrixWorld(true);
      _m.copy(camera.matrixWorld).invert().multiply(viewmodel.root.matrixWorld);
      _f.set(0, 0, -1).transformDirection(_m); // transformDirection 은 길이만 맞추므로 z 축소가 그대로 든다
      for (const g of glasses) { g.material.uniforms.uAim.value.set(_f.x / -_f.z, _f.y / -_f.z); if (g.userData.adsOnly) g.visible = hip < 0.4; }
    },
  };
}

/** 정점에 구운 그늘과 모서리 마모를 먹인다. CSM 패치 뒤에 부른다(기존 훅을 이어 부른다) */
export function applyGunShader(mat) {
  const v = mat.userData.gun, prev = mat.onBeforeCompile;
  const uniforms = {
    uWearCol: { value: v.wear?.color ?? new THREE.Color(1, 1, 1) },
    uWearRMA: { value: new THREE.Vector4(v.wear?.rough ?? 0.5, v.wear?.metal ?? 0, v.wear ? 1 : 0, v.alt ? 1 : 0) },
    uAltCol: { value: v.alt ?? new THREE.Color(1, 1, 1) },
  };
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aGun; varying vec4 vGun;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvGun = aGun;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vGun; uniform vec3 uWearCol, uAltCol; uniform vec4 uWearRMA;')
      .replace('#include <map_fragment>', /* glsl */`
        vec4 gTex = texture2D(map, vMapUv); vec4 gOrm = texture2D(roughnessMap, vMapUv);
        vec3 gCol = mix(gTex.rgb, uAltCol * (0.55 + 0.9 * dot(gTex.rgb, vec3(0.333))), vGun.z * uWearRMA.w);
        float gWear = smoothstep(0.42, 0.78, vGun.y + (gOrm.a - 0.5) * 0.7) * uWearRMA.z;
        gCol = mix(gCol, uWearCol, gWear * 0.8);
        float gAo = vGun.x;
        gCol *= mix(0.55, 1.0, smoothstep(0.0, 0.55, gAo));   // 틈새 먼지와 기름때
        diffuseColor.rgb *= gCol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * mix(gOrm.g, uWearRMA.x, gWear), 0.08, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, uWearRMA.y, gWear);')
      .replace('#include <aomap_fragment>', /* glsl */`
        reflectedLight.indirectDiffuse *= gAo;
        reflectedLight.directDiffuse *= mix(0.6, 1.0, gAo);
        reflectedLight.indirectSpecular *= clamp(pow(saturate(dot(geometryNormal, geometryViewDir)) + gAo, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + gAo, 0.0, 1.0);
        reflectedLight.directSpecular *= smoothstep(0.0, 0.5, gAo);`);
  };
  mat.customProgramCacheKey = () => 'lookgun1';
  mat.needsUpdate = true;
}
