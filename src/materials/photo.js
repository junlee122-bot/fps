/**
 * src/materials/photo.js: 사진 재질 (look/trial1 시험).
 *
 * 합성기(synth.js)와 같은 모양의 텍스처 3장 { map, normalMap, ormMap } 을 돌려준다. 그래서 표면 셰이더는
 * 재질이 합성인지 사진인지 모른다. 원본은 Poly Haven(CC0)이고 _prepare.py 가 WebP 로 묶는다.
 *
 * 색은 원본을 그대로 쓰지 않는다. 평균색으로 나눈 비율(무늬)에 우리 목표 알베도를 곱한다:
 *   결과 = 목표색 × (원본 / 원본평균)^대비
 * 그래서 재질을 바꿔도 노출과 팔레트의 기준이 원본 사진에 끌려가지 않는다.
 */
import * as THREE from 'three';
import manifest from './photo/manifest.js';

const FS_VERT = /* glsl */`
  out vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const PACK_FRAG = /* glsl */`
  precision highp float;
  in vec2 vUv;
  layout(location = 0) out vec4 oAlbedo;
  layout(location = 1) out vec4 oORM;
  layout(location = 2) out vec4 oNormal;
  uniform sampler2D tA, tN, tM;
  uniform vec3 uMean, uTarget;
  uniform vec4 uTune;   // x 대비, y 채도, z 거칠기 배율, w 노멀 세기
  void main() {
    vec3 ratio = pow(max(texture(tA, vUv).rgb / uMean, vec3(1e-4)), vec3(uTune.x));
    float l = dot(ratio, vec3(0.2126, 0.7152, 0.0722));
    vec3 alb = clamp(uTarget * mix(vec3(l), ratio, uTune.y), 0.0, 1.0);
    vec3 m = texture(tM, vUv).rgb;
    vec3 n = texture(tN, vUv).xyz * 2.0 - 1.0;
    n = normalize(vec3(n.xy * uTune.w, max(n.z, 0.05)));
    oAlbedo = vec4(alb, 1.0);
    oORM = vec4(m.r, clamp(m.g * uTune.z, 0.04, 1.0), 0.0, m.b);
    oNormal = vec4(n * 0.5 + 0.5, m.b);
  }
`;

// 템플릿 URL: 하네스 서버는 그대로 서빙하고, vite build 는 이 꼴을 찾아 파일을 묶는다
const urlOf = (stem) => new URL(`./photo/${stem}.webp`, import.meta.url).href;

async function loadTexture(file, colorSpace) {
  const img = new Image();
  img.src = urlOf(file);
  await img.decode();
  const t = new THREE.Texture(img);
  t.colorSpace = colorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** 쓰는 재질과 하늘을 한꺼번에 받는다 (부팅 전에 1회) */
export async function loadPhotoSet(names, skyName = 'sky') {
  const sets = {};
  const jobs = names.map(async (n) => {
    const [a, nn, m] = await Promise.all([
      loadTexture(`${n}_a`, THREE.SRGBColorSpace), loadTexture(`${n}_n`, THREE.NoColorSpace), loadTexture(`${n}_m`, THREE.NoColorSpace)]);
    sets[n] = { a, n: nn, m, meta: manifest.sets[n] };
  });
  let sky = null;
  jobs.push(loadTexture(skyName, THREE.NoColorSpace).then((t) => { t.wrapT = THREE.ClampToEdgeWrapping; sky = { texture: t, meta: manifest.skies[skyName] }; }));
  await Promise.all(jobs);
  return { sets, sky };
}

/** 원본 3장 → 우리 재질 텍스처 3장 (밉맵 포함). 다 쓰면 dispose() */
export class PhotoPacker {
  constructor({ renderer }) {
    this.renderer = renderer;
    this._scene = new THREE.Scene();
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: PACK_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tA: { value: null }, tN: { value: null }, tM: { value: null }, uMean: { value: new THREE.Vector3() }, uTarget: { value: new THREE.Vector3() }, uTune: { value: new THREE.Vector4() } },
    });
    this.mat.name = 'PHOTO_PACK';
    this._quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this._scene.add(this._quad);
  }

  /**
   * src: loadPhotoSet().sets[name], opts: { lum 목표 휘도(선형), tint [r,g,b] 목표 색(없으면 원본 평균색), contrast, chroma, rough, normal }
   */
  pack(name, src, { lum, tint = null, contrast = 1, chroma = 1, rough = 1, normal = 1 }) {
    const mean = src.meta.meanLinear, c = tint ?? mean;
    const cl = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const u = this.mat.uniforms;
    u.tA.value = src.a; u.tN.value = src.n; u.tM.value = src.m;
    u.uMean.value.fromArray(mean);
    // 채도는 목표색에도 같은 비율로 적용한다 (무늬만 옅어지고 바탕색이 남는 일이 없게)
    u.uTarget.value.set(...c.map((v) => (cl + (v - cl) * chroma) * (lum / cl)));
    u.uTune.value.set(contrast, chroma, rough, normal);
    const size = src.meta.size;
    const rt = new THREE.WebGLRenderTarget(size, size, {
      count: 3, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
    });
    rt.textures[0].colorSpace = THREE.SRGBColorSpace;
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    rt.textures.forEach((t, i) => {
      if (i) t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true; t.anisotropy = aniso; t.name = `${name}.photo${i}`;
    });
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(rt);
    this.renderer.render(this._scene, this._cam);
    this.renderer.setRenderTarget(prev);
    return { map: rt.textures[0], ormMap: rt.textures[1], normalMap: rt.textures[2], albedoLum: lum };
  }

  dispose(photo) {
    this.mat.dispose(); this._quad.geometry.dispose();
    for (const s of Object.values(photo.sets)) { s.a.dispose(); s.n.dispose(); s.m.dispose(); }
  }
}
