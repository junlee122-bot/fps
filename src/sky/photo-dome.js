/**
 * src/sky/photo-dome.js: 사진 하늘 돔 (look/trial1).
 *
 * 등장방형 하늘 사진(위 반구, sqrt 부호화)을 샷의 태양 방위에 맞춰 돌려 붙이고, 지평선에 먼 산 능선을 세운다.
 * 태양 원반은 사진에서 이미 눌러 두었다. 직사광과 그림자는 종전대로 CSM 이 맡는다.
 * 아래 반구는 마당 반사광이다. 눈에는 지면이 가리므로 환경광에만 보인다.
 */
import * as THREE from 'three';

const MAX_PEAKS = 4;

/** 하늘 사진을 64×16 으로 줄여 코사인 가중 휘도를 적분한다 (부팅 1회, CPU) */
function liftedIrradiance(img, lift) {
  const W = 64, H = 16, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data; let sum = 0;
  for (let y = 0; y < H; y++) {
    const el = (Math.PI / 2) * (1 - (y + 0.5) / H), w = Math.sin(el) * Math.cos(el) * (Math.PI / 2 / H) * (2 * Math.PI / W);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, f = (k) => (px[i + k] / 255) ** 2;
      sum += w * (0.2126 * f(0) + 0.7152 * f(1) + 0.0722 * f(2)) ** lift;
    }
  }
  return sum;
}

/** 수평면이 받는 직사광과 하늘빛. skyIrradiance 를 주면(밤) 태양에 묶지 않는다. 빛 굽기(look/gi/_bake.mjs)도 이 값을 쓴다 */
export function photoSkyLight(sun, cfg) {
  const direct = sun.intensity * Math.sin(THREE.MathUtils.degToRad(Math.max(sun.elev, 1)));
  return { direct, sky: cfg.skyIrradiance ?? cfg.diffuseRatio * Math.max(direct, 0.6) }; // 0.6: 낮은 해, 실내 샷에서도 하늘이 꺼지지 않게
}

export function createPhotoDome({ texture, meta }, cfg, envDesat, visible) {
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, glslVersion: THREE.GLSL3,
    uniforms: {
      sunPosition: { value: new THREE.Vector3(0, 1, 0) },
      tSky: { value: texture }, uSkyGain: { value: 1 }, uSunU: { value: meta.sunU },
      uGround: { value: new THREE.Color(0, 0, 0) }, envDesat, visibleDome: visible,
      uPeaks: { value: Array.from({ length: MAX_PEAKS }, (_, i) => {
        const p = cfg.peaks?.[i]; return p ? new THREE.Vector3(...p.map((d) => THREE.MathUtils.degToRad(d))) : new THREE.Vector3(0, 0, 1);
      }) },
      uSunLight: { value: 1 }, uLift: { value: cfg.lift ?? 1 }, uTint: { value: new THREE.Vector3(...(cfg.tint ?? [1, 1, 1])) },
    },
    vertexShader: /* glsl */`
      out vec3 vWorldPos;
      void main() {
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float; precision highp int;
      in vec3 vWorldPos;
      layout(location = 0) out vec4 oColor;
      uniform sampler2D tSky; uniform vec3 sunPosition, uGround, uPeaks[${MAX_PEAKS}];
      uniform vec3 uTint; uniform float uSkyGain, uSunU, envDesat, visibleDome, uSunLight, uLift;
      const float TAU = 6.283185307179586;
      uint lb(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
      float h2(ivec2 p, uint s) { return float(lb(uint(p.x + 8192) * 0x9E3779B1u ^ uint(p.y + 8192) * 0x85EBCA77u ^ s)) / 4294967296.0; }
      // 방위 방향으로 per 칸마다 이어지는 값노이즈
      float vn(vec2 p, int per, uint s) {
        ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        int x0 = ((i.x % per) + per) % per, x1 = (x0 + 1) % per;
        return mix(mix(h2(ivec2(x0, i.y), s), h2(ivec2(x1, i.y), s), f.x), mix(h2(ivec2(x0, i.y + 1), s), h2(ivec2(x1, i.y + 1), s), f.x), f.y);
      }
      float fbm(float a, float y, int per, uint s) {
        float r = 0.0, w = 0.5; float fp = float(per);
        for (int o = 0; o < 5; o++) { r += w * vn(vec2(a * fp, y * fp), per, s + uint(o) * 101u); w *= 0.5; fp *= 2.0; per *= 2; }
        return r;
      }
      float ridgeLine(float a, int per, uint s) {
        float r = 0.0, w = 0.5; int p = per;
        for (int o = 0; o < 6; o++) { float n = vn(vec2(a * float(p), 0.5), p, s + uint(o) * 57u); r += w * (1.0 - abs(2.0 * n - 1.0)); w *= 0.48; p *= 2; }
        return r;
      }
      vec3 sky(vec3 d, float sunAz, float lod) {
        float az = atan(d.x, -d.z);
        vec2 uv = vec2(uSunU + (az - sunAz) / TAU, clamp(asin(clamp(d.y, 0.0, 1.0)) / (TAU * 0.25), 0.002, 0.998));
        vec3 e = textureLod(tSky, uv, lod).rgb;
        e *= e;                                         // sqrt 부호화 풀기
        float l = max(dot(e, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
        return e * (pow(l, uLift) / l) * uSkyGain * uTint;      // 색은 두고 밝기 폭만 줄인다
      }
      void main() {
        vec3 d = normalize(vWorldPos - cameraPosition);
        float sunAz = atan(sunPosition.x, -sunPosition.z);
        bool env = visibleDome < 0.5;
        vec3 c = sky(d, sunAz, env ? 3.0 : 0.0);
        // 지평선 하늘: 산이 멀수록 이 색으로 묻힌다
        vec3 hz = sky(normalize(vec3(d.x, 0.10 * length(d.xz), d.z)), sunAz, 6.0);
        float hzl = dot(hz, vec3(0.2126, 0.7152, 0.0722));
        hz = mix(hz, vec3(hzl), 0.35) * 1.15;
        c = mix(c, hz, 0.75 * exp(-max(d.y, 0.0) * 16.0)); // 지평선 옅은 안개
        float az = atan(d.x, -d.z), a01 = az / TAU + 0.5;
        float elev = asin(clamp(d.y, -1.0, 1.0));
        float px = env ? 0.012 : max(fwidth(elev), 0.0004);
        if (elev < 0.32) {
          for (int L = 0; L < 3; L++) {
            float n = ridgeLine(a01, L == 0 ? 11 : (L == 1 ? 17 : 29), 0x11u + uint(L) * 7u);
            float h;
            if (L == 0) {
              h = 0.045 + 0.060 * n;
              float warp = (ridgeLine(a01 + 0.37, 9, 0x5Du) - 0.5) * 0.30; // 봉우리 좌우를 비대칭으로 흔든다
              for (int k = 0; k < ${MAX_PEAKS}; k++) {
                float dz = az + warp - uPeaks[k].x; dz -= TAU * floor(dz / TAU + 0.5);
                float t = abs(dz) / uPeaks[k].z;
                float prof = exp(-t * t * 0.75) * 0.8 + 0.2 / (1.0 + t * t);   // 둥근 바위 봉우리 + 길게 끌리는 능선
                h = max(h, mix(h, uPeaks[k].y * (0.80 + 0.36 * n), prof));
              }
            } else h = L == 1 ? 0.016 + 0.052 * n : 0.006 + 0.032 * n;
            float m = 1.0 - smoothstep(h - px, h + px, elev);
            if (m <= 0.0) continue;
            // 산 거죽: 솔숲과 드러난 화강암. 비탈 음영은 좌우 두 표본의 차
            int per = L == 0 ? 46 : (L == 1 ? 60 : 84);
            float eu = elev / TAU * 0.7;
            float f0 = fbm(a01, eu, per, 0x90u + uint(L)), f1 = fbm(a01 + 0.0016, eu + 0.0008, per, 0x90u + uint(L));
            float rel = clamp(0.72 + (f0 - f1) * 3.2, 0.30, 1.15);
            float hh = elev / max(h, 1e-3);
            float rock = L == 0 ? smoothstep(0.56, 0.70, f0 + 0.20 * (hh - 0.55)) * smoothstep(0.25, 0.7, hh) * 0.55 : 0.0;
            vec3 alb = mix(vec3(0.060, 0.072, 0.040), vec3(0.26, 0.245, 0.215), rock);
            vec3 lit = alb * rel * uSunLight;
            float air = L == 0 ? 0.34 : (L == 1 ? 0.24 : 0.12);
            air = clamp(air + 0.18 * (1.0 - clamp(elev / max(h, 1e-3), 0.0, 1.0)), 0.0, 1.0); // 골짜기 안개
            c = mix(c, mix(lit, hz * 0.92, air), m);
          }
        }
        if (d.y < 0.0) c = mix(c, uGround, smoothstep(0.0, 0.03, -d.y));
        c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), envDesat);
        oColor = vec4(c, 1.0);
      }
    `,
  });
  mat.name = 'PHOTO_DOME';
  // 부호화 단위의 수평면 조도 (lift 를 먹인 값. 어두운 쪽이 들리므로 원본 조도로 나누면 과해진다)
  const El = liftedIrradiance(texture.image, cfg.lift ?? 1);
  /** 샷 태양에 맞춰 하늘 밝기와 지면 반사광을 정한다 (샷 구성의 순수 함수) */
  mat.userData.setSun = (sun) => {
    const { direct, sky } = photoSkyLight(sun, cfg);
    const u = mat.uniforms;
    u.uSkyGain.value = sky / El;
    const bounce = (direct + sky) * cfg.groundVisible / Math.PI;
    u.uGround.value.setRGB(...cfg.groundAlbedo.map((v) => v * bounce));
    u.uSunLight.value = (direct * 1.1 + sky) / Math.PI;
  };
  return mat;
}
