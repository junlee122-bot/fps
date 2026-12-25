/**
 * src/look/gi.js: 구운 간접광(gi/<때>.bin)과 젖은 바닥 반사를 재질에 먹인다 (look/trial1).
 *
 * 모든 표준 재질에 같은 조각을 잇는다: 환경광 확산을 격자의 방향별 조도로 바꾸고, 환경 반사는 하늘이 가려진 만큼 줄인다.
 * 밤에는 격자의 1차 모멘트를 등불 방향으로 보고 반짝임을 하나 더한다. 직사광과 그림자는 종전대로 CSM 이 맡는다.
 */
import * as THREE from 'three';
import { GRID, GI_GLSL, sampleIrradiance } from './gi/grid.js';

export async function loadGi(name) {
  const res = await fetch(new URL(`./gi/${name}.bin`, import.meta.url).href);
  if (!res.ok) throw new Error(`gi/${name}.bin ${res.status}`);
  const buf = await res.arrayBuffer(), { nx, ny, nz } = GRID, n = nx * ny * nz * 4;
  if (buf.byteLength !== n * 6) throw new Error(`gi/${name}.bin 크기 불일치: ${buf.byteLength} != ${n * 6}`);
  return [0, 1, 2].map((c) => {
    const t = new THREE.Data3DTexture(new Uint16Array(buf, c * n * 2, n), nx, nz, ny);
    t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; t.name = `gi_${name}_${c}`;
    return t;
  });
}

/** 열린 하늘 아래(격자 꼭대기 한가운데) 조도의 휘도: 반사 가림의 기준 */
export function openIrradiance(tex) {
  const { nx, ny, nz } = GRID, i = ((ny - 1) * nz + (nz >> 1)) * nx + (nx >> 1), f = THREE.DataUtils.fromHalfFloat, v = new Float32Array(12 * nx * ny * nz > 0 ? 12 : 0);
  let E = 0;
  tex.forEach((t, c) => { const d = t.image.data, s = [0, 1, 2, 3].map((q) => f(d[i * 4 + q])), L = Math.hypot(s[1], s[2], s[3]), r = Math.min(L / Math.max(s[0], 1e-6), 0.999), q = 0.5 * (1 + s[2] / Math.max(L, 1e-7)), p = 1 + 2 * r, a = (1 - r) / (1 + r); E += [0.2126, 0.7152, 0.0722][c] * Math.PI * s[0] * (a + (1 - a) * (p + 1) * Math.max(q, 0) ** p); });
  return v && E;
}

const WET_PARS = /* glsl */`
  uniform sampler2D uMirror; uniform mat4 uMirrorVP; uniform vec4 uWetTune; // x 웅덩이 양, y 물결, z 반사 세기, w 최대 밉
`;
// 물기: 흙은 어두워지고 매끈해지며, 낮은 곳에는 물이 고인다. 높이(surfORM.a)가 낮을수록 먼저 잠긴다
const WET_MAIN = /* glsl */`
  float wetUp = smoothstep(0.55, 0.95, surfN.y);
  float wetPool = 0.0;
  {
    #ifdef LOOK_MIRROR
      float wn = 0.60 * sfVn(vSurfWPos.xz * 0.21 + 3.1, 0x21u) + 0.28 * sfVn(vSurfWPos.xz * 0.63, 0x43u) + 0.12 * sfVn(vSurfWPos.xz * 2.9, 0x65u);
      wetPool = smoothstep(0.0, 0.10, wn - (1.0 - uWetTune.x) - (surfORM.a - 0.5) * 0.16) * wetUp;
    #endif
    float damp = mix(0.55, 1.0, wetUp) * uGiMisc.z;
    diffuseColor.rgb *= mix(1.0, mix(0.50, 0.30, wetPool), damp);
    roughnessFactor = mix(roughnessFactor, mix(clamp(roughnessFactor * 0.62, 0.42, 0.7), 0.05, wetPool), damp);
    normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, wetPool * 0.96));
  }
`;
const GI_MAIN = /* glsl */`
  {
    vec3 giN = inverseTransformDirection(normal, viewMatrix);
    vec3 giP = giUvw(vGiPos + inverseTransformDirection(nonPerturbedNormal, viewMatrix) * 0.45);
    vec4 gr = texture(uGiR, giP), gg = texture(uGiG, giP), gb = texture(uGiB, giP);
    vec3 giE = vec3(giE1(gr, giN), giE1(gg, giN), giE1(gb, giN)) * uGiMisc.w;
    reflectedLight.indirectDiffuse = giE * BRDF_Lambert(material.diffuseColor);
    vec3 giV = inverseTransformDirection(geometryViewDir, viewMatrix), giRd = reflect(-giV, giN);
    vec3 giEr = vec3(giE1(gr, giRd), giE1(gg, giRd), giE1(gb, giRd));
    const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
    reflectedLight.indirectSpecular *= clamp(dot(giEr, LW) / max(uGiMisc.x, 1e-4), 0.0, 1.0);
    #ifdef LOOK_LAMPSPEC
    {
      vec3 m1 = gr.yzw * LW.x + gg.yzw * LW.y + gb.yzw * LW.z; float mL = length(m1), k = mL / max(dot(vec3(gr.x, gg.x, gb.x), LW), 1e-5);
      vec3 ld = m1 / max(mL, 1e-6), lc = vec3(giE1(gr, ld), giE1(gg, ld), giE1(gb, ld)) * uGiMisc.w;
      vec3 lv = normalize((viewMatrix * vec4(ld, 0.0)).xyz);
      reflectedLight.indirectSpecular += lc * smoothstep(0.25, 0.9, k) * uGiMisc.y * saturate(dot(normal, lv)) * BRDF_GGX(lv, geometryViewDir, normal, material);
    }
    #endif
    #ifdef LOOK_MIRROR
    {
      vec4 mp = uMirrorVP * vec4(vGiPos, 1.0);
      vec2 mu = mp.xy / mp.w * 0.5 + 0.5; mu += giN.xz * uWetTune.y * (1.0 - 0.7 * wetPool);
      float fr = 0.02 + 0.98 * pow(1.0 - saturate(dot(normal, geometryViewDir)), 5.0);
      vec3 mr = textureLod(uMirror, clamp(mu, 0.002, 0.998), mix(uWetTune.w, 0.6, wetPool)).rgb;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mr * fr * uWetTune.z, uGiMisc.z * wetUp * mix(0.45, 1.0, wetPool));
    }
    #endif
  }
`;

/** 재질 하나에 잇는다. CSM, 표면, 총 셰이더 패치 뒤에 부른다. wet: null | 'damp' | 'mirror' */
export function applyGi(mat, u, { lampSpec = false, wet = null } = {}) {
  if (mat.userData.giPatched) return false;
  mat.userData.giPatched = true;
  mat.defines = mat.defines || {};
  if (lampSpec) mat.defines.LOOK_LAMPSPEC = 1;
  if (wet === 'mirror') mat.defines.LOOK_MIRROR = 1;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() ?? '';
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGiPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 gp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            gp = instanceMatrix * gp;
          #endif
          vGiPos = (modelMatrix * gp).xyz; }`);
    let f = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGiPos;\n' + GI_GLSL + (wet ? WET_PARS : ''));
    if (wet) f = f.replace('#include <lights_physical_fragment>', WET_MAIN + '\n#include <lights_physical_fragment>');
    if (!f.includes('#include <lights_fragment_end>')) throw new Error(`구운 빛을 이을 자리가 없다: ${mat.name}`);
    shader.fragmentShader = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GI_MAIN);
  };
  mat.customProgramCacheKey = () => `${key}|gi1${wet ?? ''}`;
  mat.needsUpdate = true;
  return true;
}

export { sampleIrradiance };
